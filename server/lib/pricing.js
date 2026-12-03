// Price rules shared by the storefront API and checkout.
import { read } from './jsonDb.js';
import { httpError } from './util.js';

/**
 * Scheduled sales: `price` is the sale price and `compareAtPrice` the regular
 * price. When a sale window is set and we are outside it, the product sells
 * at its regular price and shows no sale.
 */
export function effectiveProduct(p, now = new Date()) {
  const hasWindow = p.saleStartsAt || p.saleEndsAt;
  if (!hasWindow || !(p.compareAtPrice > p.price)) return p;
  const started = !p.saleStartsAt || new Date(p.saleStartsAt) <= now;
  const notEnded = !p.saleEndsAt || new Date(p.saleEndsAt) >= now;
  if (started && notEnded) return p;
  return { ...p, price: p.compareAtPrice, compareAtPrice: null, saleScheduled: started ? 'ended' : 'upcoming' };
}

export const COUPON_TYPES = ['percent', 'fixed', 'free_shipping'];

/**
 * Validates a coupon for a cart. Returns { coupon, discount, freeShipping }.
 * Throws a 400 with a customer-friendly message when it cannot be used.
 */
export async function applyCoupon(rawCode, { subtotal, customerId }) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { coupon: null, discount: 0, freeShipping: false };
  const [coupons, orders] = await Promise.all([read('coupons'), read('orders')]);
  const c = coupons.find((x) => x.code === code);
  const now = new Date();
  if (!c || !c.active) throw httpError(400, 'That code is not valid');
  if (c.startsAt && new Date(c.startsAt) > now) throw httpError(400, 'That code is not active yet');
  if (c.endsAt && new Date(c.endsAt) < now) throw httpError(400, 'That code has expired');
  if (c.maxUses && (c.usedCount || 0) >= c.maxUses) throw httpError(400, 'That code has reached its usage limit');
  if (c.minSubtotal && subtotal < c.minSubtotal) throw httpError(400, `Spend at least ₱${c.minSubtotal.toLocaleString('en-PH')} to use this code`);
  if (c.onePerCustomer && customerId) {
    const used = orders.some((o) => o.customerId === customerId && o.couponCode === code && ['paid', 'partially_refunded', 'refunded'].includes(o.paymentStatus));
    if (used) throw httpError(400, 'You have already used this code');
  }
  let discount = 0;
  if (c.type === 'percent') discount = Math.round(subtotal * Math.min(100, c.value) / 100);
  if (c.type === 'fixed') discount = Math.min(c.value, subtotal);
  return { coupon: c, discount, freeShipping: c.type === 'free_shipping' };
}
