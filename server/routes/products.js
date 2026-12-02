import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { requireAdmin } from '../lib/auth.js';
import { bool, httpError, int, money, newId, num, str, uniqueSlug } from '../lib/util.js';
import { deleteIfUnused, parseUrl, placeImage } from '../lib/files.js';

const router = Router();

const SORTS = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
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
    list = list.filter((p) => [p.name, p.brand, p.description, ...Object.values(p.specs || {})].join(' ').toLowerCase().includes(term));
  }
  if (q.min) list = list.filter((p) => p.price >= num(q.min));
  if (q.max) list = list.filter((p) => p.price <= num(q.max, Infinity));
  if (q.featured) list = list.filter((p) => p.featured);
  if (q.inStock) list = list.filter((p) => p.stock > 0);
  if (q.sale) list = list.filter((p) => p.compareAtPrice > p.price);
  return [...list].sort(SORTS[q.sort] || SORTS.newest);
}

// ---------- Public ----------

router.get('/', async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  const list = filterProducts(products.filter((p) => p.active), categories, req.query);
  const limit = int(req.query.limit, 0);
  res.json((limit ? list.slice(0, limit) : list).map((p) => withCategory(p, categories)));
});

// ---------- Admin ----------

router.get('/admin/all', requireAdmin, async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  res.json(filterProducts(products, categories, req.query).map((p) => withCategory(p, categories)));
});

router.get('/admin/:id', requireAdmin, async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  const p = products.find((x) => x.id === req.params.id);
  if (!p) throw httpError(404, 'Product not found');
  res.json(withCategory(p, categories));
});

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
  const colors = Array.isArray(body.colors) ? body.colors.map((c) => str(c, 30)).filter(Boolean).slice(0, 12) : [];

  return {
    category,
    fields: {
      name,
      brand: str(body.brand, 60),
      categoryId: category.id,
      price,
      compareAtPrice: body.compareAtPrice ? money(body.compareAtPrice) : null,
      stock: int(body.stock),
      sku: str(body.sku, 60),
      shortDescription: str(body.shortDescription, 300),
      description: str(body.description, 8000),
      specs,
      colors,
      images,
      featured: bool(body.featured),
      active: body.active === undefined ? true : bool(body.active),
    },
  };
}

router.post('/', requireAdmin, async (req, res) => {
  const categories = await read('categories');
  const { category, fields } = parseBody(req.body, categories);
  // Keep every image inside the category subfolder (copied if another product still uses it).
  fields.images = await Promise.all(fields.images.map((u) => placeImage(u, category.slug)));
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
  res.status(201).json(product);
});

router.put('/:id', requireAdmin, async (req, res) => {
  const categories = await read('categories');
  const { category, fields } = parseBody(req.body, categories);
  fields.images = await Promise.all(fields.images.map((u) => placeImage(u, category.slug, { ignoreProductId: req.params.id })));
  let removedImages = [];
  const product = await transact('products', (products) => {
    const p = products.find((x) => x.id === req.params.id);
    if (!p) throw httpError(404, 'Product not found');
    removedImages = (p.images || []).filter((u) => !fields.images.includes(u));
    if (req.body.slug && req.body.slug !== p.slug) {
      p.slug = uniqueSlug(req.body.slug, new Set(products.filter((x) => x.id !== p.id).map((x) => x.slug)));
    }
    Object.assign(p, fields, { updatedAt: new Date().toISOString() });
    return p;
  });
  await deleteIfUnused(removedImages);
  res.json(product);
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const removed = await transact('products', (products) => {
    const i = products.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Product not found');
    return products.splice(i, 1)[0];
  });
  await deleteIfUnused(removed.images || []);
  res.json({ ok: true });
});

// ---------- Public single product (keep last so it does not shadow /admin routes) ----------

router.get('/:slug', async (req, res) => {
  const [products, categories] = await Promise.all([read('products'), read('categories')]);
  const p = products.find((x) => x.slug === req.params.slug && x.active);
  if (!p) throw httpError(404, 'Product not found');
  const related = products
    .filter((x) => x.active && x.id !== p.id && x.categoryId === p.categoryId)
    .slice(0, 4)
    .map((x) => withCategory(x, categories));
  res.json({ ...withCategory(p, categories), related });
});

export default router;
