import { read, transact } from './jsonDb.js';

export const ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

/** Fields safe to show to customers. */
export function publicOrder(o) {
  if (!o) return null;
  const { stripeSessionId, stripePaymentIntent, stockDeducted, adminNote, ...rest } = o;
  return rest;
}

async function adjustStock(items, direction) {
  await transact('products', (products) => {
    for (const item of items) {
      const p = products.find((x) => x.id === item.productId);
      if (p) p.stock = Math.max(0, (p.stock || 0) + direction * item.qty);
    }
  });
}

/** Idempotent: safe to call from both the webhook and the success page. */
export async function markOrderPaid(orderId, session = {}) {
  const deduct = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o || o.paymentStatus === 'paid') return null;
    o.paymentStatus = 'paid';
    if (o.status === 'pending' || o.status === 'cancelled') o.status = 'paid';
    o.paidAt = new Date().toISOString();
    o.stripePaymentIntent = session.payment_intent || o.stripePaymentIntent || null;
    o.history = [...(o.history || []), { status: 'paid', at: o.paidAt, note: 'Payment received via Stripe' }];
    const needsStock = !o.stockDeducted;
    o.stockDeducted = true;
    return needsStock ? o.items : [];
  });
  if (deduct?.length) await adjustStock(deduct, -1);
  return Boolean(deduct);
}

export async function markOrderCancelled(orderId, note = 'Checkout expired or was not completed') {
  await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o || o.status !== 'pending' || o.paymentStatus === 'paid') return;
    o.status = 'cancelled';
    o.paymentStatus = 'unpaid';
    o.history = [...(o.history || []), { status: 'cancelled', at: new Date().toISOString(), note }];
  });
}

/** Admin status change. Cancelling a paid order puts the items back in stock (and un-cancelling takes them again). */
export async function setOrderStatus(orderId, status, note = '') {
  let stockChange = null;
  const order = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) return null;
    if (o.status === status && !note) return o;
    if (status === 'cancelled' && o.stockDeducted) {
      stockChange = { items: o.items, dir: +1 };
      o.stockDeducted = false;
    } else if (o.status === 'cancelled' && status !== 'cancelled' && o.paymentStatus === 'paid' && !o.stockDeducted) {
      stockChange = { items: o.items, dir: -1 };
      o.stockDeducted = true;
    }
    o.status = status;
    o.updatedAt = new Date().toISOString();
    o.history = [...(o.history || []), { status, at: o.updatedAt, note: note || 'Updated by admin' }];
    return o;
  });
  if (stockChange) await adjustStock(stockChange.items, stockChange.dir);
  return order;
}

export async function findOrder(pred) {
  return (await read('orders')).find(pred) || null;
}
