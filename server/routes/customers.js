// Admin view of registered customer accounts.
import { Router } from 'express';
import { read } from '../lib/jsonDb.js';
import { requireAdmin } from '../lib/auth.js';
import { publicCustomer } from './account.js';

const router = Router();

router.get('/', requireAdmin, async (req, res) => {
  const [customers, orders] = await Promise.all([read('customers'), read('orders')]);
  const list = customers
    .map((c) => {
      const mine = orders.filter((o) => o.customerId === c.id);
      const paid = mine.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
      return {
        ...publicCustomer(c),
        orderCount: mine.length,
        totalSpent: paid.reduce((s, o) => s + o.total, 0),
        lastOrderAt: mine.reduce((last, o) => (o.createdAt > last ? o.createdAt : last), ''),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list);
});

export default router;
