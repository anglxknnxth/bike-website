import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { httpError, money, newId, str } from '../lib/util.js';
import { ORDER_STATUSES, findOrder, markOrderCancelled, markOrderPaid, publicOrder, refundOrder, setOrderStatus } from '../lib/orders.js';
import { getStripe } from '../lib/stripe.js';
import { parseAddress } from './account.js';
import { withDefaults } from '../lib/siteDefaults.js';

const router = Router();

/** Orders that count as sales, and what they are worth after refunds. */
export const isSale = (o) => ['paid', 'partially_refunded'].includes(o.paymentStatus) && o.status !== 'cancelled';
export const netTotal = (o) => o.total - (o.refunds || []).reduce((s, r) => s + r.amount, 0);
const saleDate = (o) => o.paidAt || o.createdAt;

/**
 * Courier details from an admin request. For the store's own delivery the rider
 * is copied onto the order (so later rider edits do not change old orders) and
 * the order number doubles as the tracking number.
 */
async function shippingFields(body, orderId) {
  const courier = str(body.courier, 60);
  const out = { courier, trackingNumber: str(body.trackingNumber, 80), trackingUrl: safeUrl(body.trackingUrl), eta: str(body.eta, 10), etaWindow: str(body.etaWindow, 40) };
  const couriers = withDefaults(await read('settings')).couriers;
  const inHouse = Boolean(couriers.find((c) => c.name === courier)?.inHouse);
  out.inHouse = inHouse;
  if (inHouse) {
    const rider = (await read('riders')).find((r) => r.id === body.riderId);
    if (body.riderId && !rider) throw httpError(400, 'Choose a rider from the list');
    if (rider) out.rider = { id: rider.id, name: rider.name, phone: rider.phone, plate: rider.plate, vehicle: rider.vehicle };
    if (!out.trackingNumber) out.trackingNumber = (await findOrder((o) => o.id === orderId))?.orderNumber || '';
    out.trackingUrl = '';
  }
  return out;
}
/** Only http(s) links are stored, so a tracking link can never run script. */
const safeUrl = (v) => {
  const s = str(v, 500);
  return /^https?:\/\//i.test(s) ? s : '';
};

// Public: customers look up their order with order number + email.
router.get('/track', async (req, res) => {
  const number = str(req.query.orderNumber).toUpperCase();
  const email = str(req.query.email).toLowerCase();
  if (!number || !email) throw httpError(400, 'Enter your order number and email');
  const order = await findOrder((o) => o.orderNumber === number && o.customer.email.toLowerCase() === email);
  if (!order) throw httpError(404, 'No order found with those details');
  res.json(publicOrder(order));
});

// ---------- Admin ----------

router.get('/couriers', requireAdmin, async (req, res) => res.json(withDefaults(await read('settings')).couriers));

router.get('/', requireAdmin, async (req, res) => {
  let orders = await read('orders');
  if (req.query.status) orders = orders.filter((o) => o.status === req.query.status);
  if (req.query.customerId) orders = orders.filter((o) => o.customerId === req.query.customerId);
  if (req.query.q) {
    const t = String(req.query.q).toLowerCase();
    orders = orders.filter((o) => [o.orderNumber, o.customer.name, o.customer.email, o.customer.phone, o.trackingNumber, o.couponCode].join(' ').toLowerCase().includes(t));
  }
  res.json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

router.get('/stats', requireAdmin, async (req, res) => {
  const [orders, products, customers, subscribers, reviews] = await Promise.all([read('orders'), read('products'), read('customers'), read('subscribers'), read('reviews')]);
  const sales = orders.filter(isSale);
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const sum = (list) => list.reduce((s, o) => s + netTotal(o), 0);

  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const list = sales.filter((o) => saleDate(o).slice(0, 10) === key);
    days.push({ date: key, revenue: sum(list), orders: list.length });
  }

  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const list = sales.filter((o) => saleDate(o).slice(0, 7) === key);
    months.push({ month: key, revenue: sum(list), orders: list.length });
  }
  const thisMonth = months.at(-1);
  const lastMonth = months.at(-2);
  const countIn = (list, key) => list.filter((x) => (x.createdAt || '').slice(0, 7) === key).length;

  res.json({
    revenue: sum(sales),
    paidOrders: sales.length,
    totalOrders: orders.length,
    byStatus,
    productCount: products.length,
    activeProducts: products.filter((p) => p.active).length,
    customerCount: customers.length,
    subscriberCount: subscribers.length,
    lowStock: products.filter((p) => p.active && p.stock <= 3).map((p) => ({ id: p.id, name: p.name, stock: p.stock, image: p.images?.[0] || '' })),
    recent: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    newReviews: reviews.filter((r) => !r.seen).length,
    latestReviews: [...reviews].sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 5).map((r) => ({ id: r.id, productName: r.productName, productImage: r.productImage, name: r.name, rating: r.rating, title: r.title, body: r.body, pinned: Boolean(r.pinned), hidden: Boolean(r.hidden), seen: Boolean(r.seen), createdAt: r.createdAt })),
    days,
    months,
    month: {
      revenue: thisMonth.revenue,
      prevRevenue: lastMonth.revenue,
      orders: countIn(orders, thisMonth.month),
      prevOrders: countIn(orders, lastMonth.month),
      customers: countIn(customers, thisMonth.month),
      prevCustomers: countIn(customers, lastMonth.month),
      todayRevenue: days.at(-1).revenue,
    },
  });
});

router.get('/:id', requireAdmin, async (req, res) => {
  const order = await findOrder((o) => o.id === req.params.id);
  if (!order) throw httpError(404, 'Order not found');
  res.json(order);
});

// Status change. Shipping can carry the courier and tracking number.
router.patch('/:id', requireAdmin, async (req, res) => {
  const status = str(req.body.status);
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, 'Invalid status');
  const extra = {};
  if (['shipped', 'out_for_delivery'].includes(status)) Object.assign(extra, await shippingFields(req.body, req.params.id));
  if (status === 'delivered') extra.receivedBy = str(req.body.receivedBy, 80);
  const before = await findOrder((o) => o.id === req.params.id);
  const order = await setOrderStatus(req.params.id, status, str(req.body.note, 300), req.user.username, extra);
  if (!order) throw httpError(404, 'Order not found');
  await logActivity(req, 'order.status', { type: 'order', id: order.id, label: order.orderNumber }, `${before?.status} → ${status}`);
  res.json(order);
});

// Courier / tracking and delivery details can be corrected at any time.
router.patch('/:id/details', requireAdmin, async (req, res) => {
  const changes = [];
  const ship = req.body.courier !== undefined ? await shippingFields(req.body, req.params.id) : null;
  const order = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === req.params.id);
    if (!o) throw httpError(404, 'Order not found');
    if (ship) {
      Object.assign(o, ship);
      if (!ship.inHouse) delete o.rider;
      changes.push('shipping');
    }
    if (req.body.receivedBy !== undefined) { o.receivedBy = str(req.body.receivedBy, 80); changes.push('received by'); }
    if (req.body.customer) {
      const c = req.body.customer;
      if (c.name !== undefined) o.customer.name = str(c.name, 100) || o.customer.name;
      if (c.phone !== undefined) o.customer.phone = str(c.phone, 30);
      if (c.address) o.customer.address = parseAddress(c.address);
      changes.push('delivery details');
    }
    o.updatedAt = new Date().toISOString();
    return o;
  });
  await logActivity(req, 'order.details', { type: 'order', id: order.id, label: order.orderNumber }, `Updated ${changes.join(', ')}`);
  res.json(order);
});

// Internal notes, never shown to the customer.
router.post('/:id/notes', requireAdmin, async (req, res) => {
  const text = str(req.body.text, 1000);
  if (!text) throw httpError(400, 'Write a note first');
  const order = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === req.params.id);
    if (!o) throw httpError(404, 'Order not found');
    o.adminNotes = [...(o.adminNotes || []), { id: newId(), text, by: req.user.username, at: new Date().toISOString() }];
    return o;
  });
  await logActivity(req, 'order.note', { type: 'order', id: order.id, label: order.orderNumber });
  res.json(order);
});

router.post('/:id/refund', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const amount = req.body.amount === '' || req.body.amount == null ? null : money(req.body.amount);
  const order = await refundOrder(req.params.id, { amount, restock: Boolean(req.body.restock), reason: str(req.body.reason, 200), by: req.user.username });
  const last = order.refunds.at(-1);
  await logActivity(req, 'order.refund', { type: 'order', id: order.id, label: order.orderNumber }, `₱${last.amount}${req.body.restock ? ', restocked' : ''}`);
  res.json(order);
});

// Re-checks the Stripe Checkout Session (handy in local dev when no webhook is running).
router.post('/:id/sync-payment', requireAdmin, async (req, res) => {
  const order = await findOrder((o) => o.id === req.params.id);
  if (!order) throw httpError(404, 'Order not found');
  const stripe = getStripe();
  if (!stripe || !order.stripeSessionId) throw httpError(400, 'No Stripe session for this order');
  const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
  if (session.payment_status === 'paid') await markOrderPaid(order.id, session);
  else if (session.status === 'expired') await markOrderCancelled(order.id);
  res.json(await findOrder((o) => o.id === order.id));
});

export default router;
