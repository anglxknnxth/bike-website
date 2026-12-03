import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { httpError, int, newId, slugify, str, uniqueSlug } from '../lib/util.js';
import { SITE_FOLDER, deleteIfUnused, ensureFolder, removeFolderIfEmpty, renameFolder } from '../lib/files.js';

const router = Router();
const RESERVED = new Set([SITE_FOLDER]);

router.get('/', async (req, res) => {
  const [categories, products] = await Promise.all([read('categories'), read('products')]);
  const counts = {};
  for (const p of products) if (p.active) counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
  res.json(categories.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)).map((c) => ({ ...c, productCount: counts[c.id] || 0 })));
});

function takenSlugs(categories, exceptId) {
  return new Set([...RESERVED, ...categories.filter((c) => c.id !== exceptId).map((c) => c.slug)]);
}

router.post('/', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const name = str(req.body.name, 80);
  if (!name) throw httpError(400, 'Category name is required');
  const category = await transact('categories', async (categories) => {
    const c = {
      id: newId(),
      name,
      slug: uniqueSlug(str(req.body.slug) || name, takenSlugs(categories)),
      description: str(req.body.description, 500),
      image: '',
      order: int(req.body.order, categories.length + 1),
      createdAt: new Date().toISOString(),
    };
    await ensureFolder(c.slug);
    categories.push(c);
    return c;
  });
  await logActivity(req, 'category.create', { type: 'category', id: category.id, label: category.name });
  res.status(201).json(category);
});

router.put('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  let renamed = null;
  let oldImage = '';
  const category = await transact('categories', async (categories) => {
    const c = categories.find((x) => x.id === req.params.id);
    if (!c) throw httpError(404, 'Category not found');
    oldImage = c.image;
    if (req.body.name !== undefined) c.name = str(req.body.name, 80) || c.name;
    if (req.body.description !== undefined) c.description = str(req.body.description, 500);
    if (req.body.order !== undefined) c.order = int(req.body.order, c.order);
    if (req.body.image !== undefined) c.image = str(req.body.image, 300);
    const wanted = req.body.slug !== undefined ? slugify(req.body.slug) : c.slug;
    if (wanted && wanted !== c.slug) {
      const slug = uniqueSlug(wanted, takenSlugs(categories, c.id));
      renamed = { from: c.slug, to: slug };
      await renameFolder(c.slug, slug);
      c.slug = slug;
      c.image = c.image.replace(`/uploads/${renamed.from}/`, `/uploads/${slug}/`);
    }
    c.updatedAt = new Date().toISOString();
    return c;
  });

  // The image folder was renamed, so update every product image path that pointed into it.
  if (renamed) {
    const prefix = `/uploads/${renamed.from}/`;
    await transact('products', (products) => {
      for (const p of products) p.images = (p.images || []).map((u) => (u.startsWith(prefix) ? `/uploads/${renamed.to}/${u.slice(prefix.length)}` : u));
    });
    await transact('settings', (s) => {
      const json = JSON.stringify(s).split(`"${prefix}`).join(`"/uploads/${renamed.to}/`);
      const next = JSON.parse(json);
      for (const k of Object.keys(s)) delete s[k];
      Object.assign(s, next);
    });
  } else if (oldImage && oldImage !== category.image) {
    await deleteIfUnused([oldImage]);
  }
  await logActivity(req, 'category.update', { type: 'category', id: category.id, label: category.name }, renamed ? `Folder renamed ${renamed.from} → ${renamed.to}` : '');
  res.json(category);
});

router.delete('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const products = await read('products');
  if (products.some((p) => p.categoryId === req.params.id)) {
    throw httpError(409, 'This category still has products. Move or delete them first.');
  }
  const removed = await transact('categories', (categories) => {
    const i = categories.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Category not found');
    return categories.splice(i, 1)[0];
  });
  if (removed.image) await deleteIfUnused([removed.image]);
  await removeFolderIfEmpty(removed.slug);
  await logActivity(req, 'category.delete', { type: 'category', id: removed.id, label: removed.name });
  res.json({ ok: true });
});

export default router;
