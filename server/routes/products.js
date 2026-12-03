import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { bool, httpError, int, money, newId, num, str, uniqueSlug } from '../lib/util.js';
import { deleteIfUnused, parseUrl, placeImage } from '../lib/files.js';
import { effectiveProduct } from '../lib/pricing.js';
import { addStockLog, variantLabel } from '../lib/orders.js';
import { parseVariants, syncTotals } from '../lib/variants.js';
import { parseCsv, sendCsv, toCsv } from '../lib/csv.js';
import { CLASSES } from '../lib/shipping.js';
import { ratingSummaries } from './reviews.js';

const router = Router();

const SORTS = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
  stock: (a, b) => a.stock - b.stock,
  rating: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.ratingCount || 0) - (a.ratingCount || 0),
};

function withCategory(p, categories) {
  const c = categories.find((x) => x.id === p.categoryId);
  return { ...p, category: c ? { id: c.id, name: c.name, slug: c.slug } : null };
}

function filterProducts(products, categories, q) {
  let list = products;
  if (q.category) {
    const cat = categories.find((c) => c.slug === q.category || c.id === q.category);
    list = cat ? list.filter((p) => p.categoryId === cat.id) : [];
  }
  if (q.q) {
    const term = String(q.q).toLowerCase();
    list = list.filter((p) => [p.name, p.brand, p.sku, p.description, ...(p.variants || []).map((v) => v.sku), ...Object.values(p.specs || {})].join(' ').toLowerCase().includes(term));
  }
  if (q.min) list = list.filter((p) => p.price >= num(q.min));
  if (q.max) list = list.filter((p) => p.price <= num(q.max, Infinity));
  if (q.featured) list = list.filter((p) => p.featured);
  if (q.inStock) list = list.filter((p) => p.stock > 0);
  if (q.lowStock) list = list.filter((p) => p.stock <= 3);
  if (q.sale) list = list.filter((p) => p.compareAtPrice > p.price);
  return [...list].sort(SORTS[q.sort] || SORTS.newest);
}

// ---------- Public ----------

/** Adds rating average/count from visible reviews. */
const withRating = (p, ratings) => {
  const r = ratings.get(p.id);
  return r ? { ...p, rating: Math.round((r.sum / r.count) * 10) / 10, ratingCount: r.count } : { ...p, rating: 0, ratingCount: 0 };
};

router.get('/', async (req, res) => {
  const [products, categories, ratings] = await Promise.all([read('products'), read('categories'), ratingSummaries()]);
  const live = products.filter((p) => p.active).map((p) => withRating(effectiveProduct(p), ratings));
  const list = filterProducts(live, categories, req.query);
  const limit = int(req.query.limit, 0);
  res.json((limit ? list.slice(0, limit) : list).map((p) => withCategory(p, categories)));
});

// ---------- Admin ----------

router.get('/admin/all', requireAdmin, async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  res.json(filterProducts(products, categories, req.query).map((p) => withCategory(p, categories)));
});

// Export every variant as one CSV row (open in Excel / Google Sheets, edit, import back).
const CSV_COLUMNS = [
  { key: 'product_slug', get: (r) => r.p.slug },
  { key: 'name', get: (r) => r.p.name },
  { key: 'brand', get: (r) => r.p.brand },
  { key: 'category', get: (r) => r.category },
  { key: 'price', get: (r) => r.p.price },
  { key: 'compare_at_price', get: (r) => r.p.compareAtPrice ?? '' },
  { key: 'sku', get: (r) => r.v.sku },
  { key: 'color', get: (r) => r.v.color },
  { key: 'size', get: (r) => r.v.size },
  { key: 'stock', get: (r) => r.v.stock },
  { key: 'active', get: (r) => (r.p.active ? 'yes' : 'no') },
  { key: 'featured', get: (r) => (r.p.featured ? 'yes' : 'no') },
];

router.get('/admin/export.csv', requireAdmin, async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  const rows = [];
  for (const p of products) {
    const category = categories.find((c) => c.id === p.categoryId)?.slug || '';
    for (const v of p.variants || []) rows.push({ p, v, category });
  }
  sendCsv(res, `products-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows, CSV_COLUMNS));
});

/**
 * Import: rows are matched by SKU first, then by product_slug + color + size.
 * Matching variants get price/stock/flags updated; unknown rows for a known
 * product add a variant; unknown products are created (name + category required).
 * dryRun=true returns the planned changes without saving.
 */
router.post('/admin/import', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const rows = parseCsv(String(req.body.csv || ''));
  if (!rows.length) throw httpError(400, 'The file has no rows. Use the exported CSV as a template.');
  if (rows.length > 2000) throw httpError(400, 'Import at most 2,000 rows at a time');
  const dryRun = bool(req.body.dryRun);
  const categories = await read('categories');
  const plan = [];
  const yes = (v, fallback) => (v === '' || v == null ? fallback : /^(1|y|yes|true)$/i.test(v));

  const apply = (products) => {
    rows.forEach((r, i) => {
      const line = i + 2;
      let p = null;
      let v = null;
      if (r.sku) for (const x of products) { v = (x.variants || []).find((y) => y.sku && y.sku === r.sku); if (v) { p = x; break; } }
      if (!p && r.product_slug) {
        p = products.find((x) => x.slug === r.product_slug);
        v = p ? (p.variants || []).find((y) => y.color === (r.color || '') && y.size === (r.size || '')) : null;
      }
      const changes = [];
      if (!p) {
        const cat = categories.find((c) => c.slug === r.category || c.name.toLowerCase() === String(r.category).toLowerCase());
        if (!r.name || !cat || !(money(r.price) > 0)) {
          plan.push({ line, action: 'skip', label: r.name || r.sku || r.product_slug, detail: 'New product needs name, a valid category and a price' });
          return;
        }
        p = {
          id: newId(),
          slug: uniqueSlug(r.product_slug || r.name, new Set(products.map((x) => x.slug))),
          name: str(r.name, 120),
          brand: str(r.brand, 60),
          categoryId: cat.id,
          price: money(r.price),
          compareAtPrice: r.compare_at_price ? money(r.compare_at_price) : null,
          sku: '',
          shortDescription: '',
          description: '',
          specs: {},
          images: [],
          variants: [],
          featured: yes(r.featured, false),
          active: yes(r.active, false),
          createdAt: new Date().toISOString(),
        };
        products.push(p);
        changes.push('new product (hidden until it has photos)');
      } else {
        if (r.price !== '' && r.price != null && money(r.price) > 0 && money(r.price) !== p.price) { changes.push(`price ${p.price} → ${money(r.price)}`); p.price = money(r.price); }
        if (r.compare_at_price !== undefined) {
          const cap = r.compare_at_price ? money(r.compare_at_price) : null;
          if (cap !== (p.compareAtPrice ?? null)) { changes.push(`compare-at ${p.compareAtPrice ?? '-'} → ${cap ?? '-'}`); p.compareAtPrice = cap; }
        }
        if (r.active !== undefined && r.active !== '' && yes(r.active) !== p.active) { p.active = yes(r.active); changes.push(p.active ? 'shown' : 'hidden'); }
        if (r.featured !== undefined && r.featured !== '' && yes(r.featured) !== Boolean(p.featured)) { p.featured = yes(r.featured); changes.push(p.featured ? 'featured' : 'unfeatured'); }
      }
      if (!v) {
        v = { id: newId(), color: str(r.color, 30), size: str(r.size, 20), sku: str(r.sku, 60), stock: int(r.stock) };
        p.variants = [...(p.variants || []), v];
        changes.push(`new variant ${variantLabel(v)} (stock ${v.stock})`);
      } else if (r.stock !== '' && r.stock != null && int(r.stock) !== v.stock) {
        changes.push(`${variantLabel(v)} stock ${v.stock} → ${int(r.stock)}`);
        plan.stock = [...(plan.stock || []), { productId: p.id, productName: p.name, variantId: v.id, variantLabel: variantLabel(v), before: v.stock, after: int(r.stock) }];
        v.stock = int(r.stock);
      }
      syncTotals(p);
      plan.push({ line, action: changes.length ? 'update' : 'same', label: `${p.name}${v ? ` · ${variantLabel(v)}` : ''}`, detail: changes.join(', ') });
    });
  };

  if (dryRun) {
    apply(await read('products'));
  } else {
    await transact('products', (products) => apply(products));
    await addStockLog((plan.stock || []).map((l) => ({ ...l, delta: l.after - l.before, reason: 'CSV import', by: req.user.username })));
    await logActivity(req, 'product.import', { type: 'product', label: `${rows.length} rows` }, `${plan.filter((x) => x.action === 'update').length} updated`);
  }
  res.json({ dryRun, rows: plan.map(({ line, action, label, detail }) => ({ line, action, label, detail })) });
});

// Bulk actions on many products at once.
router.post('/admin/bulk', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const ids = new Set(Array.isArray(req.body.ids) ? req.body.ids.map(String) : []);
  const action = str(req.body.action);
  if (!ids.size) throw httpError(400, 'Select at least one product');
  const ACTIONS = ['show', 'hide', 'feature', 'unfeature', 'price', 'delete'];
  if (!ACTIONS.includes(action)) throw httpError(400, 'Unknown action');
  const percent = num(req.body.percent);
  if (action === 'price' && (!percent || percent <= -100 || percent > 500)) throw httpError(400, 'Enter a percent between -99 and 500');
  let removedImages = [];
  const count = await transact('products', (products) => {
    let n = 0;
    for (let i = products.length - 1; i >= 0; i--) {
      const p = products[i];
      if (!ids.has(p.id)) continue;
      n++;
      if (action === 'show') p.active = true;
      if (action === 'hide') p.active = false;
      if (action === 'feature') p.featured = true;
      if (action === 'unfeature') p.featured = false;
      if (action === 'price') p.price = Math.max(1, Math.round(p.price * (1 + percent / 100)));
      if (action === 'delete') {
        removedImages.push(...(p.images || []));
        products.splice(i, 1);
      } else p.updatedAt = new Date().toISOString();
    }
    return n;
  });
  if (removedImages.length) await deleteIfUnused(removedImages);
  await logActivity(req, `product.bulk`, { type: 'product', label: `${count} products` }, action === 'price' ? `price ${percent > 0 ? '+' : ''}${percent}%` : action);
  res.json({ ok: true, count });
});

router.get('/admin/:id/stocklog', requireAdmin, async (req, res) => {
  const log = (await read('stocklog')).filter((l) => l.productId === req.params.id);
  res.json(log.reverse().slice(0, 200));
});

router.get('/admin/:id', requireAdmin, async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  const p = products.find((x) => x.id === req.params.id);
  if (!p) throw httpError(404, 'Product not found');
  res.json(withCategory(p, categories));
});

/**
 * Photos can move to another folder when the category changes, so color photos are
 * matched by position in the photo list and only kept for colors that still exist.
 */
function remapColorImages(fields, originalImages) {
  const colors = new Set((fields.variants || []).map((v) => v.color).filter(Boolean));
  const out = {};
  for (const [color, url] of Object.entries(fields.colorImages || {})) {
    const i = originalImages.indexOf(url);
    if (colors.has(color) && i >= 0) out[color] = fields.images[i];
  }
  return out;
}

/** Normalizes the admin form body into product fields. */
function parseBody(body, categories) {
  const name = str(body.name, 120);
  if (!name) throw httpError(400, 'Product name is required');
  const category = categories.find((c) => c.id === body.categoryId);
  if (!category) throw httpError(400, 'Choose a category');
  const price = money(body.price);
  if (price <= 0) throw httpError(400, 'Price must be more than 0');

  const specs = {};
  if (body.specs && typeof body.specs === 'object') {
    for (const [k, v] of Object.entries(body.specs).slice(0, 30)) {
      const key = str(k, 40);
      const val = str(String(v ?? ''), 200);
      if (key && val) specs[key] = val;
    }
  }
  const images = Array.isArray(body.images) ? body.images.filter((u) => parseUrl(u)).slice(0, 12) : [];
  const sku = str(body.sku, 60);
  const date = (v) => (v ? new Date(v).toISOString() : null);
  const fields = {
    name,
    brand: str(body.brand, 60),
    categoryId: category.id,
    price,
    compareAtPrice: body.compareAtPrice ? money(body.compareAtPrice) : null,
    saleStartsAt: date(body.saleStartsAt),
    saleEndsAt: date(body.saleEndsAt),
    sku,
    shortDescription: str(body.shortDescription, 300),
    description: str(body.description, 8000),
    specs,
    images,
    variants: parseVariants(body.variants, sku),
    // { "Forest Green": "/uploads/...jpg" }: the photo shown when a customer picks that color.
    colorImages: body.colorImages && typeof body.colorImages === 'object' ? Object.fromEntries(Object.entries(body.colorImages).filter(([c, u]) => typeof u === 'string' && images.includes(u) && str(c, 30))) : {},
    variantsReview: false,
    featured: bool(body.featured),
    active: body.active === undefined ? true : bool(body.active),
    shippingClass: CLASSES.includes(body.shippingClass) ? body.shippingClass : 'bulky',
  };
  syncTotals(fields);
  return { category, fields };
}

const stockDiff = (before, after, p, by) => {
  const out = [];
  for (const v of after) {
    const old = before.find((x) => x.id === v.id);
    const prev = old ? old.stock : 0;
    if (prev !== v.stock) out.push({ productId: p.id, productName: p.name, variantId: v.id, variantLabel: variantLabel(v), before: prev, after: v.stock, delta: v.stock - prev, reason: old ? 'Manual edit' : 'New variant', by });
  }
  for (const old of before) {
    if (!after.some((v) => v.id === old.id) && old.stock) out.push({ productId: p.id, productName: p.name, variantId: old.id, variantLabel: variantLabel(old), before: old.stock, after: 0, delta: -old.stock, reason: 'Variant removed', by });
  }
  return out;
};

router.post('/', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const categories = await read('categories');
  const { category, fields } = parseBody(req.body, categories);
  // Keep every image inside the category subfolder (copied if another product still uses it).
  const original = fields.images;
  fields.images = await Promise.all(fields.images.map((u) => placeImage(u, category.slug)));
  fields.colorImages = remapColorImages(fields, original);
  const product = await transact('products', (products) => {
    const p = {
      id: newId(),
      slug: uniqueSlug(req.body.slug || fields.name, new Set(products.map((x) => x.slug))),
      ...fields,
      createdAt: new Date().toISOString(),
    };
    products.push(p);
    return p;
  });
  await addStockLog(stockDiff([], product.variants, product, req.user.username));
  await logActivity(req, 'product.create', { type: 'product', id: product.id, label: product.name });
  res.status(201).json(product);
});

router.put('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const categories = await read('categories');
  const { category, fields } = parseBody(req.body, categories);
  const original = fields.images;
  fields.images = await Promise.all(fields.images.map((u) => placeImage(u, category.slug, { ignoreProductId: req.params.id })));
  fields.colorImages = remapColorImages(fields, original);
  let removedImages = [];
  let beforeVariants = [];
  let priceNote = '';
  const product = await transact('products', (products) => {
    const p = products.find((x) => x.id === req.params.id);
    if (!p) throw httpError(404, 'Product not found');
    removedImages = (p.images || []).filter((u) => !fields.images.includes(u));
    beforeVariants = p.variants || [];
    if (p.price !== fields.price) priceNote = `price ${p.price} → ${fields.price}`;
    if (req.body.slug && req.body.slug !== p.slug) {
      p.slug = uniqueSlug(req.body.slug, new Set(products.filter((x) => x.id !== p.id).map((x) => x.slug)));
    }
    Object.assign(p, fields, { updatedAt: new Date().toISOString() });
    return p;
  });
  await deleteIfUnused(removedImages);
  const diff = stockDiff(beforeVariants, product.variants, product, req.user.username);
  await addStockLog(diff);
  await logActivity(req, 'product.update', { type: 'product', id: product.id, label: product.name }, [priceNote, diff.length ? `${diff.length} stock change(s)` : ''].filter(Boolean).join(', '));
  res.json(product);
});

router.delete('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const removed = await transact('products', (products) => {
    const i = products.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Product not found');
    return products.splice(i, 1)[0];
  });
  await deleteIfUnused(removed.images || []);
  await logActivity(req, 'product.delete', { type: 'product', id: removed.id, label: removed.name });
  res.json({ ok: true });
});

// ---------- Public single product (keep last so it does not shadow /admin routes) ----------

router.get('/:slug', async (req, res) => {
  const [products, categories, ratings] = await Promise.all([read('products'), read('categories'), ratingSummaries()]);
  const p = products.find((x) => x.slug === req.params.slug && x.active);
  if (!p) throw httpError(404, 'Product not found');
  const related = products
    .filter((x) => x.active && x.id !== p.id && x.categoryId === p.categoryId)
    .slice(0, 8)
    .map((x) => withCategory(withRating(effectiveProduct(x), ratings), categories));
  res.json({ ...withCategory(withRating(effectiveProduct(p), ratings), categories), related });
});

export default router;
