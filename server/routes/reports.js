// Sales reports for a date range, plus CSV exports for accounting.
import { Router } from 'express';
import { read } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { sendCsv, toCsv } from '../lib/csv.js';
import { httpError } from '../lib/util.js';
import { isSale, netTotal } from './orders.js';

const router = Router();
router.use(requireAdmin, allow(...MANAGERS));

const DAY = 864e5;
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, local time). Defaults to the last 30 days. */
function range(q) {
  const to = q.to ? new Date(`${q.to}T23:59:59.999`) : new Date();
  const from = q.from ? new Date(`${q.from}T00:00:00`) : new Date(to.getTime() - 29 * DAY);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) throw httpError(400, 'Invalid date range');
  if (to - from > 3 * 366 * DAY) throw httpError(400, 'Pick a range of 3 years or less');
  from.setHours(0, 0, 0, 0);
  return { from, to };
}
const inRange = (iso, { from, to }) => {
  const t = new Date(iso);
  return t >= from && t <= to;
};
const saleDate = (o) => o.paidAt || o.createdAt;

router.get('/sales', async (req, res) => {
  const r = range(req.query);
  const [orders, products, categories] = await Promise.all([read('orders'), read('products'), read('categories')]);
  const sales = orders.filter((o) => isSale(o) && inRange(saleDate(o), r));
  const revenue = sales.reduce((s, o) => s + netTotal(o), 0);
  const refunds = orders.flatMap((o) => (o.refunds || []).filter((x) => inRange(x.at, r)).map((x) => x.amount)).reduce((s, n) => s + n, 0);
  const discounts = sales.reduce((s, o) => s + (o.discount || 0), 0);
  const shipping = sales.reduce((s, o) => s + (o.shippingFee || 0), 0);

  // Daily series (zero-filled).
  const byDay = new Map();
  for (let t = new Date(r.from); t <= r.to; t = new Date(t.getTime() + DAY)) byDay.set(dayKey(t), { date: dayKey(t), revenue: 0, orders: 0 });
  for (const o of sales) {
    const k = dayKey(saleDate(o));
    const d = byDay.get(k);
    if (d) {
      d.revenue += netTotal(o);
      d.orders += 1;
    }
  }

  // Best sellers and categories by units and gross line revenue.
  const prod = new Map();
  for (const o of sales) {
    for (const i of o.items) {
      const cur = prod.get(i.productId) || { productId: i.productId, name: i.name, image: i.image, units: 0, revenue: 0 };
      cur.units += i.qty;
      cur.revenue += i.lineTotal ?? i.price * i.qty;
      prod.set(i.productId, cur);
    }
  }
  const bestSellers = [...prod.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, 50);
  const cat = new Map();
  for (const ps of prod.values()) {
    const p = products.find((x) => x.id === ps.productId);
    const c = categories.find((x) => x.id === p?.categoryId);
    const key = c?.name || 'Uncategorized';
    const cur = cat.get(key) || { name: key, units: 0, revenue: 0 };
    cur.units += ps.units;
    cur.revenue += ps.revenue;
    cat.set(key, cur);
  }
  const coupons = new Map();
  for (const o of sales.filter((x) => x.couponCode)) {
    const cur = coupons.get(o.couponCode) || { code: o.couponCode, orders: 0, discount: 0 };
    cur.orders += 1;
    cur.discount += o.discount || 0;
    coupons.set(o.couponCode, cur);
  }

  // Customers who spent the most in the range.
  const customers = await read('customers');
  const spend = new Map();
  for (const o of sales) {
    const key = o.customerId || o.customer.email;
    const cur = spend.get(key) || { customerId: o.customerId || null, name: o.customer.name, email: o.customer.email, orders: 0, spent: 0, last: '' };
    cur.orders += 1;
    cur.spent += netTotal(o);
    if (saleDate(o) > cur.last) cur.last = saleDate(o);
    spend.set(key, cur);
  }
  const topCustomers = [...spend.values()]
    .map((c) => ({ ...c, name: customers.find((x) => x.id === c.customerId)?.name || c.name }))
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 20);

  res.json({
    from: dayKey(r.from),
    to: dayKey(r.to),
    revenue,
    orders: sales.length,
    averageOrder: sales.length ? revenue / sales.length : 0,
    units: [...prod.values()].reduce((s, p) => s + p.units, 0),
    refunds,
    discounts,
    shipping,
    newCustomers: customers.filter((c) => inRange(c.createdAt, r)).length,
    days: [...byDay.values()],
    bestSellers,
    categories: [...cat.values()].sort((a, b) => b.revenue - a.revenue),
    coupons: [...coupons.values()].sort((a, b) => b.orders - a.orders),
    topCustomers,
  });
});

// ---------- CSV exports ----------

router.get('/export/orders.csv', async (req, res) => {
  const r = range(req.query);
  const orders = (await read('orders')).filter((o) => inRange(o.createdAt, r)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rows = orders.flatMap((o) => o.items.map((i, idx) => ({ o, i, first: idx === 0 })));
  const money = (n) => (n == null ? '' : Number(n).toFixed(2));
  const csv = toCsv(rows, [
    { label: 'order_number', get: (x) => x.o.orderNumber },
    { label: 'date', get: (x) => x.o.createdAt },
    { label: 'paid_at', get: (x) => x.o.paidAt || '' },
    { label: 'status', get: (x) => x.o.status },
    { label: 'payment', get: (x) => x.o.paymentStatus },
    { label: 'customer', get: (x) => x.o.customer.name },
    { label: 'email', get: (x) => x.o.customer.email },
    { label: 'phone', get: (x) => x.o.customer.phone },
    { label: 'city', get: (x) => x.o.customer.address?.city },
    { label: 'province', get: (x) => x.o.customer.address?.province },
    { label: 'item', get: (x) => x.i.name },
    { label: 'variant', get: (x) => [x.i.color, x.i.size].filter(Boolean).join(' / ') },
    { label: 'sku', get: (x) => x.i.sku || '' },
    { label: 'qty', get: (x) => x.i.qty },
    { label: 'unit_price', get: (x) => money(x.i.price) },
    { label: 'line_total', get: (x) => money(x.i.lineTotal ?? x.i.price * x.i.qty) },
    // Order-level amounts only on the first line so sums in Excel stay correct.
    { label: 'subtotal', get: (x) => (x.first ? money(x.o.subtotal) : '') },
    { label: 'discount', get: (x) => (x.first ? money(x.o.discount || 0) : '') },
    { label: 'coupon', get: (x) => (x.first ? x.o.couponCode || '' : '') },
    { label: 'shipping', get: (x) => (x.first ? money(x.o.shippingFee) : '') },
    { label: 'total', get: (x) => (x.first ? money(x.o.total) : '') },
    { label: 'refunded', get: (x) => (x.first ? money((x.o.refunds || []).reduce((s, y) => s + y.amount, 0)) : '') },
    { label: 'courier', get: (x) => (x.first ? x.o.courier || '' : '') },
    { label: 'tracking', get: (x) => (x.first ? x.o.trackingNumber || '' : '') },
  ]);
  sendCsv(res, `orders-${dayKey(r.from)}-to-${dayKey(r.to)}.csv`, csv);
});

router.get('/export/customers.csv', async (req, res) => {
  const [customers, orders] = await Promise.all([read('customers'), read('orders')]);
  const csv = toCsv(customers, [
    { label: 'name', key: 'name' },
    { label: 'email', key: 'email' },
    { label: 'phone', key: 'phone' },
    { label: 'address', get: (c) => [c.address?.line1, c.address?.barangay].filter(Boolean).join(', ') },
    { label: 'city', get: (c) => c.address?.city },
    { label: 'province', get: (c) => c.address?.province },
    { label: 'zip', get: (c) => c.address?.zip },
    { label: 'orders', get: (c) => orders.filter((o) => o.customerId === c.id).length },
    { label: 'total_spent', get: (c) => orders.filter((o) => o.customerId === c.id && isSale(o)).reduce((s, o) => s + netTotal(o), 0).toFixed(2) },
    { label: 'joined', key: 'createdAt' },
    { label: 'disabled', get: (c) => (c.disabled ? 'yes' : 'no') },
  ]);
  sendCsv(res, `customers-${dayKey(new Date())}.csv`, csv);
});

router.get('/export/subscribers.csv', async (req, res) => {
  const subs = await read('subscribers');
  sendCsv(res, `subscribers-${dayKey(new Date())}.csv`, toCsv(subs, [{ label: 'email', key: 'email' }, { label: 'subscribed', key: 'createdAt' }]));
});

export default router;
