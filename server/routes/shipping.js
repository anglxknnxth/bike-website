// Shipping rates: public quote for the cart/checkout, admin config editor.
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { computeShipping, parseShipping, shippingConfig } from '../lib/shipping.js';
import { applyCoupon, effectiveProduct } from '../lib/pricing.js';
import { int, str } from '../lib/util.js';
import { parseAddress } from './account.js';

const router = Router();

/** Builds shipping lines and subtotal for cart items from the database (never trusts browser prices). */
export async function cartLines(items) {
  const products = await read('products');
  const lines = [];
  let subtotal = 0;
  for (const it of Array.isArray(items) ? items.slice(0, 50) : []) {
    const p = products.find((x) => x.id === String(it?.productId) && x.active);
    const qty = int(it?.qty);
    if (!p || qty <= 0) continue;
    lines.push({ shippingClass: p.shippingClass, qty });
    subtotal += effectiveProduct(p).price * qty;
  }
  return { lines, subtotal };
}

// Public: live shipping estimate for the checkout page.
router.post('/quote', async (req, res) => {
  const settings = await read('settings');
  const { lines, subtotal } = await cartLines(req.body.items);
  let discount = 0;
  let freeShippingCoupon = false;
  if (req.body.couponCode) {
    try {
      const c = await applyCoupon(req.body.couponCode, { subtotal, customerId: null });
      discount = c.discount;
      freeShippingCoupon = c.freeShipping;
    } catch {
      /* invalid codes are reported by the coupon check, not here */
    }
  }
  const quote = computeShipping(shippingConfig(settings), {
    lines,
    subtotal: subtotal - discount,
    address: parseAddress(req.body.address || {}),
    method: str(req.body.method) === 'pickup' ? 'pickup' : 'delivery',
    freeShippingCoupon,
  });
  res.json({ ...quote, subtotal, discount });
});

router.get('/config', requireAdmin, async (req, res) => {
  res.json(shippingConfig(await read('settings')));
});

router.put('/config', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const config = parseShipping(req.body);
  await transact('settings', (s) => {
    s.shippingRates = config;
  });
  await logActivity(req, 'shipping.update', { type: 'settings', label: 'Shipping rates' }, `${config.zones.length} zones`);
  res.json(config);
});

// Admin calculator: try any address and cart mix without placing an order.
router.post('/test', requireAdmin, async (req, res) => {
  const config = req.body.config ? parseShipping(req.body.config) : shippingConfig(await read('settings'));
  const lines = ['small', 'medium', 'bulky'].map((c) => ({ shippingClass: c, qty: int(req.body.counts?.[c]) })).filter((l) => l.qty > 0);
  res.json(computeShipping(config, { lines, subtotal: Number(req.body.subtotal) || 0, address: parseAddress(req.body.address || {}), method: req.body.method === 'pickup' ? 'pickup' : 'delivery' }));
});

export default router;
