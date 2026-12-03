import { read, transact } from './jsonDb.js';
import { newId } from './util.js';
import { getStripe } from './stripe.js';
import { findVariant, syncTotals, variantLabel } from './variants.js';

export { variantLabel };

export const ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

/** Fields safe to show to customers. */
export function publicOrder(o) {
  if (!o) return null;
  const { stripeSessionId, stripePaymentIntent, stockDeducted, adminNote, adminNotes, ...rest } = o;
  return { ...rest, refunds: (o.refunds || []).map(({ stripeRefundId, by, ...r }) => r) };
}

/**
 * Moves stock for order lines (direction -1 = sold, +1 = returned) and records
 * every change in the stock log. Lines with a variantId adjust that variant.
 */
export async function adjustStock(items, direction, reason, by = 'system', orderNumber = '') {
  const log = [];
  await transact('products', (products) => {
    for (const item of items) {
      const p = products.find((x) => x.id === item.productId);
      if (!p) continue;
      const delta = direction * item.qty;
      const v = findVariant(p, item);
      if (v) {
        const before = v.stock || 0;
        v.stock = Math.max(0, before + delta);
        syncTotals(p);
        log.push({ productId: p.id, productName: p.name, variantId: v.id, variantLabel: variantLabel(v), before, after: v.stock });
      } else {
        const before = p.stock || 0;
        p.stock = Math.max(0, before + delta);
        log.push({ productId: p.id, productName: p.name, variantId: null, variantLabel: '', before, after: p.stock });
      }
    }
  });
  await addStockLog(log.map((l) => ({ ...l, delta: l.after - l.before, reason, by, orderNumber })));
}


export async function addStockLog(entries) {
  if (!entries.length) return;
  const at = new Date().toISOString();
  await transact('stocklog', (list) => {
    for (const e of entries) list.push({ id: newId(), at, ...e });
    if (list.length > 10000) list.splice(0, list.length - 10000);
  });
}

/** Idempotent: safe to call from both the webhook and the success page. */
export async function markOrderPaid(orderId, session = {}) {
  let couponCode = null;
  const deduct = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o || o.paymentStatus === 'paid') return null;
    o.paymentStatus = 'paid';
    if (o.status === 'pending' || o.status === 'cancelled') o.status = 'paid';
    o.paidAt = new Date().toISOString();
    o.stripePaymentIntent = session.payment_intent || o.stripePaymentIntent || null;
    o.history = [...(o.history || []), { status: 'paid', at: o.paidAt, note: 'Payment received via Stripe' }];
    couponCode = o.couponCode || null;
    const needsStock = !o.stockDeducted;
    o.stockDeducted = true;
    return needsStock ? { items: o.items, orderNumber: o.orderNumber } : { items: [] };
  });
  if (deduct?.items.length) await adjustStock(deduct.items, -1, 'Sold', 'system', deduct.orderNumber);
  if (deduct && couponCode) {
    await transact('coupons', (coupons) => {
      const c = coupons.find((x) => x.code === couponCode);
      if (c) c.usedCount = (c.usedCount || 0) + 1;
    });
  }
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
export async function setOrderStatus(orderId, status, note = '', by = 'admin', extra = {}) {
  let stockChange = null;
  const order = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) return null;
    if (o.status === status && !note) return o;
    if (status === 'cancelled' && o.stockDeducted) {
      stockChange = { items: o.items, dir: +1, reason: 'Order cancelled', orderNumber: o.orderNumber };
      o.stockDeducted = false;
    } else if (o.status === 'cancelled' && status !== 'cancelled' && o.paymentStatus === 'paid' && !o.stockDeducted) {
      stockChange = { items: o.items, dir: -1, reason: 'Order reopened', orderNumber: o.orderNumber };
      o.stockDeducted = true;
    }
    // Shipping details can be given when the parcel leaves or goes out for delivery.
    for (const k of ['courier', 'trackingNumber', 'trackingUrl', 'eta', 'etaWindow', 'inHouse', 'rider']) if (extra[k] !== undefined && extra[k] !== '') o[k] = extra[k];
    if (status === 'delivered' && extra.receivedBy) o.receivedBy = extra.receivedBy;
    const stamp = new Date().toISOString();
    o.statusTimes = { ...(o.statusTimes || {}), [status]: stamp };
    if (status === 'shipped') o.shippedAt = o.shippedAt || stamp;
    if (status === 'out_for_delivery') o.outForDeliveryAt = stamp;
    if (status === 'delivered') o.deliveredAt = o.deliveredAt || stamp;
    o.status = status;
    o.updatedAt = new Date().toISOString();
    const shipNote =
      ['shipped', 'out_for_delivery'].includes(status) && o.courier
        ? o.inHouse && o.rider
          ? `Our rider ${o.rider.name}${o.etaWindow ? ` · ${o.etaWindow}` : ''}`
          : `${o.courier}${o.trackingNumber ? ` · Tracking ${o.trackingNumber}` : ''}`
        : status === 'delivered' && o.receivedBy
          ? `Received by ${o.receivedBy}`
          : '';
    o.history = [...(o.history || []), { status, at: o.updatedAt, note: [note, shipNote].filter(Boolean).join(' · ') || `Updated by ${by}` }];
    return o;
  });
  if (stockChange) await adjustStock(stockChange.items, stockChange.dir, stockChange.reason, by, stockChange.orderNumber);
  return order;
}

/**
 * Refunds a paid order through Stripe. amount = null means the remaining balance.
 * restock = true returns the items to inventory (full refunds only).
 */
export async function refundOrder(orderId, { amount = null, restock = false, reason = '', by = 'admin' } = {}) {
  const order = await findOrder((o) => o.id === orderId);
  if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
  if (order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded') throw Object.assign(new Error('Only paid orders can be refunded'), { status: 400 });
  const refunded = (order.refunds || []).reduce((s, r) => s + r.amount, 0);
  const remaining = Math.round((order.total - refunded) * 100) / 100;
  const value = amount == null ? remaining : Math.round(Number(amount) * 100) / 100;
  if (!(value > 0) || value > remaining) throw Object.assign(new Error(`Refund amount must be between 0 and ${remaining}`), { status: 400 });
  const stripe = getStripe();
  if (!stripe) throw Object.assign(new Error('Stripe is not configured'), { status: 503 });
  if (!order.stripePaymentIntent) throw Object.assign(new Error('No Stripe payment found for this order. Refund it in the Stripe dashboard.'), { status: 400 });

  const refund = await stripe.refunds.create({ payment_intent: order.stripePaymentIntent, amount: Math.round(value * 100), metadata: { orderNumber: order.orderNumber } });
  const full = value === remaining;
  let restockItems = null;
  const updated = await transact('orders', (orders) => {
    const o = orders.find((x) => x.id === orderId);
    const at = new Date().toISOString();
    o.refunds = [...(o.refunds || []), { id: newId(), amount: value, reason, at, by, stripeRefundId: refund.id, status: refund.status }];
    o.paymentStatus = full ? 'refunded' : 'partially_refunded';
    if (full && restock && o.stockDeducted) {
      restockItems = o.items;
      o.stockDeducted = false;
    }
    if (full) o.status = 'cancelled';
    o.history = [...(o.history || []), { status: o.status, at, note: `Refunded ₱${value.toLocaleString('en-PH')}${reason ? ` (${reason})` : ''}${restockItems ? ', items restocked' : ''}` }];
    return o;
  });
  if (restockItems) await adjustStock(restockItems, +1, 'Refund restock', by, updated.orderNumber);
  return updated;
}

export async function findOrder(pred) {
  return (await read('orders')).find(pred) || null;
}
