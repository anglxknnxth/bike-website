// Product variants: every product has variants [{ id, color, size, sku, stock }].
// product.stock is always the sum of its variants, and product.colors the unique colors.
import { transact } from './jsonDb.js';
import { int, newId, str } from './util.js';

export const variantLabel = (v) => [v.color, v.size].filter(Boolean).join(' / ') || 'Default';
/** "Bundok Trail 29 (Forest Green / M)" or just the name for single-variant products. */
export const variantsLabel = (p, v) => (v && (v.color || v.size) ? `${p.name} (${variantLabel(v)})` : p.name);

export function syncTotals(p) {
  p.stock = (p.variants || []).reduce((s, v) => s + (v.stock || 0), 0);
  p.colors = [...new Set((p.variants || []).map((v) => v.color).filter(Boolean))];
  p.sizes = [...new Set((p.variants || []).map((v) => v.size).filter(Boolean))];
  return p;
}

/** Builds variants for an old product that only had colors[] and one stock number. Stock is split evenly. */
export function legacyVariants(p) {
  const colors = p.colors?.length ? p.colors : [''];
  const total = p.stock || 0;
  const each = Math.floor(total / colors.length);
  const extra = total - each * colors.length;
  return colors.map((color, i) => ({
    id: newId(),
    color,
    size: '',
    sku: p.sku ? (colors.length > 1 ? `${p.sku}-${String(i + 1).padStart(2, '0')}` : p.sku) : '',
    stock: each + (i === 0 ? extra : 0),
  }));
}

/** One-time upgrade of stored products. Safe to run on every start. */
export async function migrateVariants() {
  let changed = 0;
  await transact('products', (products) => {
    for (const p of products) {
      if (Array.isArray(p.variants) && p.variants.length) continue;
      p.variants = legacyVariants(p);
      p.variantsReview = p.variants.length > 1;
      syncTotals(p);
      changed++;
    }
  });
  if (changed) console.log(`[variants] Upgraded ${changed} product(s) to per-variant stock`);
}

/** Cleans variants sent by the admin form, keeping existing ids so stock history lines up. */
export function parseVariants(list, fallbackSku = '') {
  const rows = (Array.isArray(list) ? list : []).slice(0, 60).map((v) => ({
    id: typeof v?.id === 'string' && /^[a-z0-9]{6,20}$/.test(v.id) ? v.id : newId(),
    color: str(v?.color, 30),
    size: str(v?.size, 20),
    sku: str(v?.sku, 60),
    stock: int(v?.stock),
  }));
  if (!rows.length) rows.push({ id: newId(), color: '', size: '', sku: fallbackSku, stock: 0 });
  const seen = new Set();
  for (const r of rows) {
    const key = `${r.color.toLowerCase()}|${r.size.toLowerCase()}`;
    if (seen.has(key)) {
      const err = new Error(`Two variants have the same color and size (${[r.color, r.size].filter(Boolean).join(' / ') || 'default'})`);
      err.status = 400;
      throw err;
    }
    seen.add(key);
  }
  return rows;
}

/** Finds the variant an order/cart line refers to (old lines only have a color). */
export function findVariant(p, { variantId, color } = {}) {
  const vs = p.variants || [];
  return (variantId && vs.find((v) => v.id === variantId)) || (color && vs.find((v) => v.color === color && !v.size)) || (color && vs.find((v) => v.color === color)) || (vs.length === 1 ? vs[0] : null);
}
