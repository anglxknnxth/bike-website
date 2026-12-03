// Product reviews from customers who bought the product.
// Visible right away; admins can hide, pin (featured on the home page and on top of lists) and reply.
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin, requireCustomer } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { bool, httpError, int, newId, str } from '../lib/util.js';

const router = Router();
const BOUGHT = ['paid', 'partially_refunded'];

/** Short public name: "Juan D." */
export const displayName = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Customer';
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.` : parts[0];
};

const publicReview = (r) => ({
  id: r.id,
  productId: r.productId,
  productName: r.productName,
  productSlug: r.productSlug,
  productImage: r.productImage,
  variant: r.variant,
  name: r.name,
  rating: r.rating,
  title: r.title,
  body: r.body,
  pinned: Boolean(r.pinned),
  verified: true,
  reply: r.reply || null,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

const sortReviews = (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt.localeCompare(a.createdAt);

/** Average rating and count per product for the visible reviews. */
export async function ratingSummaries() {
  const map = new Map();
  for (const r of await read('reviews')) {
    if (r.hidden) continue;
    const s = map.get(r.productId) || { sum: 0, count: 0 };
    s.sum += r.rating;
    s.count += 1;
    map.set(r.productId, s);
  }
  return map;
}

export function summaryOf(list) {
  const counts = [5, 4, 3, 2, 1].map((star) => ({ star, count: list.filter((r) => r.rating === star).length }));
  const count = list.length;
  return { count, average: count ? Math.round((list.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0, counts };
}

// ---------- Public ----------

router.get('/', async (req, res) => {
  let list = (await read('reviews')).filter((r) => !r.hidden);
  if (req.query.productId) list = list.filter((r) => r.productId === req.query.productId);
  const rating = int(req.query.rating);
  const all = list;
  if (rating) list = list.filter((r) => r.rating === rating);
  const limit = Math.min(int(req.query.limit, 50) || 50, 200);
  res.json({ summary: summaryOf(all), reviews: list.sort(sortReviews).slice(0, limit).map(publicReview) });
});

router.get('/featured', async (req, res) => {
  const list = (await read('reviews')).filter((r) => !r.hidden && r.pinned).sort(sortReviews).slice(0, 12);
  res.json(list.map(publicReview));
});

// ---------- Customer ----------

/** Products the customer bought, with their existing review (if any). */
router.get('/mine', requireCustomer, async (req, res) => {
  const [orders, reviews, products] = await Promise.all([read('orders'), read('reviews'), read('products')]);
  const bought = new Map();
  for (const o of orders.filter((x) => x.customerId === req.user.sub && BOUGHT.includes(x.paymentStatus))) {
    for (const i of o.items) {
      const prev = bought.get(i.productId);
      if (!prev || o.createdAt > prev.orderedAt) bought.set(i.productId, { productId: i.productId, name: i.name, slug: i.slug, image: i.image, variant: [i.color, i.size].filter(Boolean).join(' / '), orderNumber: o.orderNumber, orderedAt: o.createdAt, status: o.status });
    }
  }
  const out = [...bought.values()]
    .filter((b) => products.some((p) => p.id === b.productId))
    .map((b) => {
      const r = reviews.find((x) => x.customerId === req.user.sub && x.productId === b.productId);
      return { ...b, review: r ? { ...publicReview(r), hidden: Boolean(r.hidden) } : null };
    })
    .sort((a, b) => b.orderedAt.localeCompare(a.orderedAt));
  res.json(out);
});

// Create or update the customer's review of a product they bought.
router.post('/', requireCustomer, async (req, res) => {
  const productId = str(req.body.productId, 30);
  const rating = int(req.body.rating);
  const title = str(req.body.title, 100);
  const body = str(req.body.body, 2000);
  if (rating < 1 || rating > 5) throw httpError(400, 'Choose 1 to 5 stars');
  if (body.length < 10) throw httpError(400, 'Please write at least a sentence about the product');
  const [orders, customers, products] = await Promise.all([read('orders'), read('customers'), read('products')]);
  const order = orders
    .filter((o) => o.customerId === req.user.sub && BOUGHT.includes(o.paymentStatus) && o.items.some((i) => i.productId === productId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!order) throw httpError(403, 'You can review products you have bought');
  const product = products.find((p) => p.id === productId);
  if (!product) throw httpError(404, 'Product not found');
  const customer = customers.find((c) => c.id === req.user.sub);
  const item = order.items.find((i) => i.productId === productId);
  const now = new Date().toISOString();
  let created = false;
  const review = await transact('reviews', (list) => {
    let r = list.find((x) => x.customerId === req.user.sub && x.productId === productId);
    if (!r) {
      r = { id: newId(), customerId: req.user.sub, productId, createdAt: now, pinned: false, hidden: false, seen: false };
      list.push(r);
      created = true;
    } else {
      r.updatedAt = now;
      r.seen = false;
    }
    Object.assign(r, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      productName: product.name,
      productSlug: product.slug,
      productImage: product.images?.[0] || item.image || '',
      variant: [item.color, item.size].filter(Boolean).join(' / '),
      name: displayName(customer?.name),
      rating,
      title,
      body,
    });
    return r;
  });
  res.status(created ? 201 : 200).json(publicReview(review));
});

// ---------- Admin ----------

router.get('/admin/all', requireAdmin, async (req, res) => {
  let list = await read('reviews');
  const customers = await read('customers');
  if (req.query.status === 'visible') list = list.filter((r) => !r.hidden);
  if (req.query.status === 'hidden') list = list.filter((r) => r.hidden);
  if (req.query.status === 'pinned') list = list.filter((r) => r.pinned);
  if (req.query.status === 'new') list = list.filter((r) => !r.seen);
  if (int(req.query.rating)) list = list.filter((r) => r.rating === int(req.query.rating));
  if (req.query.q) {
    const t = String(req.query.q).toLowerCase();
    list = list.filter((r) => [r.productName, r.name, r.title, r.body, r.orderNumber].join(' ').toLowerCase().includes(t));
  }
  res.json(
    list
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const c = customers.find((x) => x.id === r.customerId);
        return { ...publicReview(r), hidden: Boolean(r.hidden), seen: Boolean(r.seen), orderId: r.orderId, orderNumber: r.orderNumber, customerId: r.customerId, customerName: c?.name || r.name, customerEmail: c?.email || '' };
      }),
  );
});

router.get('/admin/stats', requireAdmin, async (req, res) => {
  const list = await read('reviews');
  res.json({ ...summaryOf(list.filter((r) => !r.hidden)), unseen: list.filter((r) => !r.seen).length, hidden: list.filter((r) => r.hidden).length, pinned: list.filter((r) => r.pinned).length });
});

// Pin, hide/show, reply, mark as seen. Staff can mark seen; changing what customers see needs a manager.
router.patch('/:id', requireAdmin, async (req, res) => {
  const changesVisibility = ['pinned', 'hidden', 'reply'].some((k) => req.body[k] !== undefined);
  if (changesVisibility && !MANAGERS.includes(req.user.adminRole)) throw httpError(403, 'Your role does not have access to this');
  const changes = [];
  const review = await transact('reviews', (list) => {
    const r = list.find((x) => x.id === req.params.id);
    if (!r) throw httpError(404, 'Review not found');
    if (req.body.pinned !== undefined) { r.pinned = bool(req.body.pinned); changes.push(r.pinned ? 'pinned' : 'unpinned'); }
    if (req.body.hidden !== undefined) { r.hidden = bool(req.body.hidden); changes.push(r.hidden ? 'hidden' : 'shown'); if (r.hidden) r.pinned = false; }
    if (req.body.reply !== undefined) {
      const text = str(req.body.reply, 1000);
      r.reply = text ? { text, by: req.user.name || req.user.username, at: new Date().toISOString() } : null;
      changes.push(text ? 'replied' : 'reply removed');
    }
    if (req.body.seen !== undefined) r.seen = bool(req.body.seen);
    return r;
  });
  if (changes.length) await logActivity(req, 'review.update', { type: 'review', id: review.id, label: `${review.productName} (${review.rating}★)` }, changes.join(', '));
  res.json({ ...publicReview(review), hidden: Boolean(review.hidden), seen: Boolean(review.seen) });
});

router.post('/admin/seen', requireAdmin, async (req, res) => {
  await transact('reviews', (list) => {
    for (const r of list) r.seen = true;
  });
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const removed = await transact('reviews', (list) => {
    const i = list.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Review not found');
    return list.splice(i, 1)[0];
  });
  await logActivity(req, 'review.delete', { type: 'review', id: removed.id, label: `${removed.productName} (${removed.rating}★)` });
  res.json({ ok: true });
});

export default router;
