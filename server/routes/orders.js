import { Router } from 'express';
import { read } from '../lib/jsonDb.js';
import { requireAdmin } from '../lib/auth.js';
import { httpError, str } from '../lib/util.js';
import { ORDER_STATUSES, findOrder, markOrderCancelled, markOrderPaid, publicOrder, setOrderStatus } from '../lib/orders.js';
import { getStripe } from '../lib/stripe.js';

const router = Router();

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

router.get('/', requireAdmin, async (req, res) => {
  let orders = await read('orders');
  if (req.query.status) orders = orders.filter((o) => o.status === req.query.status);
  if (req.query.q) {
    const t = String(req.query.q).toLowerCase();
    orders = orders.filter((o) => [o.orderNumber, o.customer.name, o.customer.email, o.customer.phone].join(' ').toLowerCase().includes(t));
  }
  res.json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

router.get('/stats', requireAdmin, async (req, res) => {
  const [orders, products, customers, subscribers] = await Promise.all([read('orders'), read('products'), read('customers'), read('subscribers')]);
  const paid = orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const paidDate = (o) => o.paidAt || o.createdAt;
  const sum = (list) => list.reduce((s, o) => s + o.total, 0);

  // Last 30 days of paid revenue.
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = paid.filter((o) => paidDate(o).slice(0, 10) === key);
    days.push({ date: key, revenue: sum(dayOrders), orders: dayOrders.length });
  }

  // Last 12 months of paid revenue.
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const list = paid.filter((o) => paidDate(o).slice(0, 7) === key);
    months.push({ month: key, revenue: sum(list), orders: list.length });
  }
  const thisMonth = months.at(-1);
  const lastMonth = months.at(-2);
  const monthKey = thisMonth.month;
  const prevKey = lastMonth.month;
  const countIn = (list, key, field = 'createdAt') => list.filter((x) => (x[field] || '').slice(0, 7) === key).length;
  const todayKey = now.toISOString().slice(0, 10);

  res.json({
    revenue: sum(paid),
    paidOrders: paid.length,
    totalOrders: orders.length,
    byStatus,
    productCount: products.length,
    activeProducts: products.filter((p) => p.active).length,
    customerCount: customers.length,
    subscriberCount: subscribers.length,
    lowStock: products.filter((p) => p.active && p.stock <= 3).map((p) => ({ id: p.id, name: p.name, stock: p.stock, image: p.images?.[0] || '' })),
    recent: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    days,
    months,
    month: {
      revenue: thisMonth.revenue,
      prevRevenue: lastMonth.revenue,
      orders: countIn(orders, monthKey),
      prevOrders: countIn(orders, prevKey),
      customers: countIn(customers, monthKey),
      prevCustomers: countIn(customers, prevKey),
      todayRevenue: days.at(-1).revenue,
    },
    today: todayKey,
  });
});

router.get('/:id', requireAdmin, async (req, res) => {
  const order = await findOrder((o) => o.id === req.params.id);
  if (!order) throw httpError(404, 'Order not found');
  res.json(order);
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const status = str(req.body.status);
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, 'Invalid status');
  const order = await setOrderStatus(req.params.id, status, str(req.body.note, 300));
  if (!order) throw httpError(404, 'Order not found');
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
