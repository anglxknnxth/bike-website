// Admin view of registered customer accounts.
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { publicOrder } from '../lib/orders.js';
import { bool, httpError, str } from '../lib/util.js';
import { publicCustomer } from './account.js';
import { isSale, netTotal } from './orders.js';

const router = Router();
router.use(requireAdmin);

const summary = (c, orders) => {
  const mine = orders.filter((o) => o.customerId === c.id);
  return {
    ...publicCustomer(c),
    disabled: Boolean(c.disabled),
    note: c.adminNote || '',
    orderCount: mine.length,
    totalSpent: mine.filter(isSale).reduce((s, o) => s + netTotal(o), 0),
    lastOrderAt: mine.reduce((last, o) => (o.createdAt > last ? o.createdAt : last), ''),
  };
};

router.get('/', async (req, res) => {
  const [customers, orders] = await Promise.all([read('customers'), read('orders')]);
  res.json(customers.map((c) => summary(c, orders)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

router.get('/:id', async (req, res) => {
  const [customers, orders] = await Promise.all([read('customers'), read('orders')]);
  const c = customers.find((x) => x.id === req.params.id);
  if (!c) throw httpError(404, 'Customer not found');
  const mine = orders.filter((o) => o.customerId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sales = mine.filter(isSale);
  res.json({
    ...summary(c, orders),
    averageOrder: sales.length ? sales.reduce((s, o) => s + netTotal(o), 0) / sales.length : 0,
    orders: mine.map((o) => ({ ...publicOrder(o), id: o.id })),
  });
});

// Disable/enable the account and keep a private note about the customer.
router.patch('/:id', allow(...MANAGERS), async (req, res) => {
  const changes = [];
  const c = await transact('customers', (list) => {
    const x = list.find((y) => y.id === req.params.id);
    if (!x) throw httpError(404, 'Customer not found');
    if (req.body.disabled !== undefined && bool(req.body.disabled) !== Boolean(x.disabled)) {
      x.disabled = bool(req.body.disabled);
      changes.push(x.disabled ? 'disabled' : 'enabled');
    }
    if (req.body.note !== undefined) {
      x.adminNote = str(req.body.note, 1000);
      changes.push('note');
    }
    return x;
  });
  await logActivity(req, 'customer.update', { type: 'customer', id: c.id, label: c.email }, changes.join(', '));
  const orders = await read('orders');
  res.json(summary(c, orders));
});

export default router;
