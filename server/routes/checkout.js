import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { getStripe } from '../lib/stripe.js';
import { findOrder, markOrderCancelled, markOrderPaid, publicOrder } from '../lib/orders.js';
import { httpError, int, isEmail, newId, orderNumber, str } from '../lib/util.js';
import { requireCustomer } from '../lib/auth.js';
import { parseAddress } from './account.js';

const router = Router();

export function shippingFor(subtotal, settings) {
  const fee = Number(settings.shipping?.fee) || 0;
  const free = Number(settings.shipping?.freeThreshold) || 0;
  return free > 0 && subtotal >= free ? 0 : fee;
}

function parseCustomer(c = {}) {
  const a = c.address || {};
  const customer = {
    name: str(c.name, 100),
    email: str(c.email, 120).toLowerCase(),
    phone: str(c.phone, 30),
    address: parseAddress(a),
  };
  const missing = [];
  if (!customer.name) missing.push('full name');
  if (!isEmail(customer.email)) missing.push('a valid email');
  if (!customer.phone) missing.push('phone number');
  if (!customer.address.line1) missing.push('street address');
  if (!customer.address.city) missing.push('city');
  if (!customer.address.province) missing.push('province');
  if (missing.length) throw httpError(400, `Please enter your ${missing.join(', ')}`);
  return customer;
}

// Creates a pending order from the cart and returns a Stripe Checkout URL.
// Prices and stock always come from the database, never from the browser.
// Only logged-in customers can check out; the order is linked to their account.
router.post('/', requireCustomer, async (req, res) => {
  const stripe = getStripe();
  if (!stripe) throw httpError(503, 'Online payment is not set up yet. Add STRIPE_SECRET_KEY to the .env file.');

  const account = (await read('customers')).find((c) => c.id === req.user.sub);
  if (!account) throw httpError(401, 'Account not found, please log in again');
  // The receipt always goes to the account email.
  const customer = parseCustomer({ ...req.body.customer, email: account.email });
  if (req.body.saveDetails) {
    await transact('customers', (list) => {
      const c = list.find((x) => x.id === account.id);
      if (!c) return;
      c.name = customer.name;
      c.phone = customer.phone;
      c.address = { ...customer.address };
      c.updatedAt = new Date().toISOString();
    });
  }
  // Lines are keyed by product + color; stock is checked per product across all its colors.
  const lines = new Map();
  for (const item of Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : []) {
    const qty = int(item?.qty);
    if (qty <= 0) continue;
    const productId = String(item.productId);
    const color = str(item.color, 30);
    const key = `${productId}|${color}`;
    const prev = lines.get(key);
    lines.set(key, { productId, color, qty: (prev?.qty || 0) + qty });
  }
  if (!lines.size) throw httpError(400, 'Your cart is empty');

  const [products, settings] = await Promise.all([read('products'), read('settings')]);
  const perProduct = new Map();
  for (const l of lines.values()) perProduct.set(l.productId, (perProduct.get(l.productId) || 0) + l.qty);
  for (const [productId, qty] of perProduct) {
    const p = products.find((x) => x.id === productId && x.active);
    if (!p) throw httpError(409, 'An item in your cart is no longer available. Please review your cart.');
    if (p.stock < qty) throw httpError(409, p.stock > 0 ? `Only ${p.stock} left of ${p.name}` : `${p.name} is sold out`);
  }
  const items = [...lines.values()].map(({ productId, color, qty }) => {
    const p = products.find((x) => x.id === productId);
    const validColor = (p.colors || []).includes(color) ? color : '';
    return { productId: p.id, name: p.name, slug: p.slug, color: validColor, price: p.price, qty, image: p.images?.[0] || '', lineTotal: p.price * qty };
  });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const shippingFee = shippingFor(subtotal, settings);
  const now = new Date().toISOString();
  const currency = String(settings.currency || 'PHP').toLowerCase();

  const order = await transact('orders', (orders) => {
    const taken = new Set(orders.map((o) => o.orderNumber));
    let number = orderNumber();
    while (taken.has(number)) number = orderNumber();
    const o = {
      id: newId(),
      orderNumber: number,
      customerId: account.id,
      customer,
      notes: str(req.body.notes, 500),
      items,
      subtotal,
      shippingFee,
      total: subtotal + shippingFee,
      currency: currency.toUpperCase(),
      status: 'pending',
      paymentStatus: 'unpaid',
      stockDeducted: false,
      stripeSessionId: null,
      history: [{ status: 'pending', at: now, note: 'Order placed, waiting for payment' }],
      createdAt: now,
    };
    orders.push(o);
    return o;
  });

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const publicUrl = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const imageFor = (img) => (publicUrl.startsWith('https://') && img ? { images: [`${publicUrl}${img}`] } : {});

  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: customer.email,
      client_reference_id: order.id,
      metadata: { orderId: order.id, orderNumber: order.orderNumber },
      line_items: [
        ...items.map((i) => ({
          quantity: i.qty,
          price_data: { currency, unit_amount: Math.round(i.price * 100), product_data: { name: i.color ? `${i.name} (${i.color})` : i.name, ...imageFor(i.image) } },
        })),
        ...(shippingFee > 0
          ? [{ quantity: 1, price_data: { currency, unit_amount: Math.round(shippingFee * 100), product_data: { name: 'Shipping' } } }]
          : []),
      ],
      success_url: `${clientUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/order/cancel?order=${encodeURIComponent(order.orderNumber)}`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    });
  } catch (err) {
    await markOrderCancelled(order.id, `Stripe error: ${err.message}`);
    console.error('[checkout] Stripe error:', err.message);
    throw httpError(502, `Payment could not be started: ${err.message}`);
  }

  await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === order.id);
    if (o) o.stripeSessionId = session.id;
  });
  res.json({ url: session.url, orderNumber: order.orderNumber });
});

// The success page calls this to confirm payment (works even without the webhook running).
router.get('/session/:id', async (req, res) => {
  const stripe = getStripe();
  if (!stripe) throw httpError(503, 'Stripe is not configured');
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(req.params.id);
  } catch {
    throw httpError(404, 'Payment session not found');
  }
  const orderId = session.metadata?.orderId;
  if (session.payment_status === 'paid' && orderId) await markOrderPaid(orderId, session);
  const order = await findOrder((o) => o.id === orderId);
  if (!order) throw httpError(404, 'Order not found');
  res.json(publicOrder(order));
});

export default router;
