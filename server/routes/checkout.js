import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { getStripe } from '../lib/stripe.js';
import { findOrder, markOrderCancelled, markOrderPaid, publicOrder } from '../lib/orders.js';
import { httpError, int, isEmail, newId, orderNumber, str } from '../lib/util.js';
import { requireCustomer } from '../lib/auth.js';
import { parseAddress } from './account.js';
import { applyCoupon, effectiveProduct } from '../lib/pricing.js';
import { computeShipping, shippingConfig } from '../lib/shipping.js';
import { findVariant, variantsLabel } from '../lib/variants.js';

const router = Router();

export function shippingFor(subtotal, settings) {
  const fee = Number(settings.shipping?.fee) || 0;
  const free = Number(settings.shipping?.freeThreshold) || 0;
  return free > 0 && subtotal >= free ? 0 : fee;
}

function parseCustomer(c = {}, { pickup = false } = {}) {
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
  if (!pickup) {
    if (!customer.address.line1) missing.push('street address');
    if (!customer.address.city) missing.push('city');
    if (!customer.address.province) missing.push('province');
  }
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
  const customer = parseCustomer({ ...req.body.customer, email: account.email }, { pickup: req.body.shippingMethod === 'pickup' });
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
  // Lines are keyed by product + variant; stock is checked per variant.
  const [products, settings] = await Promise.all([read('products'), read('settings')]);
  const lines = new Map();
  for (const item of Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : []) {
    const qty = int(item?.qty);
    if (qty <= 0) continue;
    const p = products.find((x) => x.id === String(item.productId) && x.active);
    if (!p) throw httpError(409, 'An item in your cart is no longer available. Please review your cart.');
    const v = findVariant(p, { variantId: str(item.variantId, 30), color: str(item.color, 30) });
    if (!v) throw httpError(409, `Please choose an option for ${p.name}`);
    const key = `${p.id}|${v.id}`;
    const prev = lines.get(key);
    lines.set(key, { p, v, qty: (prev?.qty || 0) + qty });
  }
  if (!lines.size) throw httpError(400, 'Your cart is empty');
  for (const { p, v, qty } of lines.values()) {
    const label = variantsLabel(p, v);
    if (v.stock < qty) throw httpError(409, v.stock > 0 ? `Only ${v.stock} left of ${label}` : `${label} is sold out`);
  }
  const items = [...lines.values()].map(({ p: raw, v, qty }) => {
    const p = effectiveProduct(raw);
    return { productId: p.id, variantId: v.id, sku: v.sku || p.sku || '', name: p.name, slug: p.slug, color: v.color, size: v.size, price: p.price, qty, image: p.colorImages?.[v.color] || p.images?.[0] || '', lineTotal: p.price * qty };
  });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const { coupon, discount, freeShipping } = await applyCoupon(req.body.couponCode, { subtotal, customerId: account.id });
  // Shipping depends on the delivery zone (from the address dropdowns) and the size of the items.
  const shipping = computeShipping(shippingConfig(settings), {
    lines: [...lines.values()].map(({ p, qty }) => ({ shippingClass: p.shippingClass, qty })),
    subtotal: subtotal - discount,
    address: customer.address,
    method: req.body.shippingMethod === 'pickup' ? 'pickup' : 'delivery',
    freeShippingCoupon: freeShipping,
  });
  const shippingFee = shipping.fee;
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
      discount,
      couponCode: coupon?.code || null,
      shippingFee,
      shippingMethod: shipping.method,
      shippingZone: shipping.zone.name,
      shippingDays: shipping.zone.days,
      shippingSubsidy: shipping.subsidy,
      ...(shipping.method === 'pickup' ? { courier: 'Store pickup' } : {}),
      total: subtotal - discount + shippingFee,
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
    // Coupons become a one-off Stripe coupon so the Stripe page shows the same total.
    const discounts = discount > 0 ? [{ coupon: (await stripe.coupons.create({ amount_off: Math.round(discount * 100), currency, duration: 'once', name: `Code ${coupon.code}`, max_redemptions: 1 })).id }] : undefined;
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: customer.email,
      client_reference_id: order.id,
      metadata: { orderId: order.id, orderNumber: order.orderNumber },
      line_items: [
        ...items.map((i) => ({
          quantity: i.qty,
          price_data: { currency, unit_amount: Math.round(i.price * 100), product_data: { name: [i.color, i.size].filter(Boolean).length ? `${i.name} (${[i.color, i.size].filter(Boolean).join(' / ')})` : i.name, ...imageFor(i.image) } },
        })),
        ...(shippingFee > 0
          ? [{ quantity: 1, price_data: { currency, unit_amount: Math.round(shippingFee * 100), product_data: { name: `Shipping: ${shipping.zone.name}` } } }]
          : []),
      ],
      success_url: `${clientUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/order/cancel?order=${encodeURIComponent(order.orderNumber)}`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      ...(discounts ? { discounts } : {}),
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
