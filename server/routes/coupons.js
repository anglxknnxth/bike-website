// Discount codes: admin CRUD plus a customer "check this code" endpoint for checkout.
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin, requireCustomer } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { applyCoupon, COUPON_TYPES } from '../lib/pricing.js';
import { bool, httpError, int, money, newId, str } from '../lib/util.js';

const router = Router();

// Customer: preview a code against the current cart subtotal.
router.post('/check', requireCustomer, async (req, res) => {
  const { coupon, discount, freeShipping } = await applyCoupon(req.body.code, { subtotal: money(req.body.subtotal), customerId: req.user.sub });
  if (!coupon) throw httpError(400, 'Enter a code');
  res.json({ code: coupon.code, type: coupon.type, value: coupon.value, discount, freeShipping, description: describe(coupon) });
});

export const describe = (c) =>
  c.type === 'percent' ? `${c.value}% off` : c.type === 'fixed' ? `₱${Number(c.value).toLocaleString('en-PH')} off` : 'Free shipping';

function parse(body) {
  const code = str(body.code, 30).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw httpError(400, 'Code: 3 to 30 letters, numbers, dash or underscore');
  const type = COUPON_TYPES.includes(body.type) ? body.type : 'percent';
  const value = type === 'free_shipping' ? 0 : money(body.value);
  if (type === 'percent' && (value <= 0 || value > 100)) throw httpError(400, 'Percent must be between 1 and 100');
  if (type === 'fixed' && value <= 0) throw httpError(400, 'Enter the amount off');
  const date = (v) => (v ? new Date(v).toISOString() : null);
  const startsAt = date(body.startsAt);
  const endsAt = date(body.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) throw httpError(400, 'End date must be after the start date');
  return {
    code,
    type,
    value,
    description: str(body.description, 200),
    minSubtotal: money(body.minSubtotal),
    maxUses: int(body.maxUses),
    onePerCustomer: bool(body.onePerCustomer),
    startsAt,
    endsAt,
    active: body.active === undefined ? true : bool(body.active),
  };
}

router.use(requireAdmin, allow(...MANAGERS));

router.get('/', async (req, res) => {
  const [coupons, orders] = await Promise.all([read('coupons'), read('orders')]);
  res.json(
    coupons
      .map((c) => {
        const paid = orders.filter((o) => o.couponCode === c.code && ['paid', 'partially_refunded'].includes(o.paymentStatus));
        return { ...c, summary: describe(c), orders: paid.length, discountGiven: paid.reduce((s, o) => s + (o.discount || 0), 0) };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
});

router.post('/', async (req, res) => {
  const fields = parse(req.body);
  const coupon = await transact('coupons', (list) => {
    if (list.some((c) => c.code === fields.code)) throw httpError(409, 'That code already exists');
    const c = { id: newId(), ...fields, usedCount: 0, createdAt: new Date().toISOString() };
    list.push(c);
    return c;
  });
  await logActivity(req, 'coupon.create', { type: 'coupon', id: coupon.id, label: coupon.code }, describe(coupon));
  res.status(201).json(coupon);
});

router.put('/:id', async (req, res) => {
  const fields = parse(req.body);
  const coupon = await transact('coupons', (list) => {
    const c = list.find((x) => x.id === req.params.id);
    if (!c) throw httpError(404, 'Coupon not found');
    if (list.some((x) => x.id !== c.id && x.code === fields.code)) throw httpError(409, 'That code already exists');
    Object.assign(c, fields, { updatedAt: new Date().toISOString() });
    return c;
  });
  await logActivity(req, 'coupon.update', { type: 'coupon', id: coupon.id, label: coupon.code }, describe(coupon));
  res.json(coupon);
});

router.delete('/:id', async (req, res) => {
  const removed = await transact('coupons', (list) => {
    const i = list.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Coupon not found');
    return list.splice(i, 1)[0];
  });
  await logActivity(req, 'coupon.delete', { type: 'coupon', id: removed.id, label: removed.code });
  res.json({ ok: true });
});

export default router;
