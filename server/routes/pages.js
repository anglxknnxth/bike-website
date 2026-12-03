// Info pages (FAQ, Shipping, Returns, Terms, Privacy and any custom page).
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { defaultPages } from '../lib/defaultPages.js';
import { bool, httpError, int, newId, slugify, str } from '../lib/util.js';

const router = Router();
const RESERVED = new Set(['admin', 'shop', 'product', 'cart', 'checkout', 'account', 'login', 'register', 'track', 'about', 'contact', 'order']);

/** Creates the starter pages the first time the server runs with no pages. */
export async function ensurePages() {
  const pages = await read('pages');
  if (pages.length) return;
  const settings = await read('settings');
  await transact('pages', (list) => {
    for (const p of defaultPages(settings.storeName, settings.contact)) list.push({ id: newId(), ...p });
  });
  console.log('[pages] Created starter pages: FAQ, Shipping, Returns, Terms, Privacy');
}

const sorted = (pages) => [...pages].sort((a, b) => (a.order || 0) - (b.order || 0) || a.title.localeCompare(b.title));

router.get('/', async (req, res) => {
  const pages = (await read('pages')).filter((p) => p.published);
  res.json(sorted(pages).map(({ id, slug, title, showInFooter }) => ({ id, slug, title, showInFooter })));
});

router.get('/admin/all', requireAdmin, async (req, res) => {
  res.json(sorted(await read('pages')));
});

router.get('/:slug', async (req, res) => {
  const page = (await read('pages')).find((p) => p.slug === req.params.slug && p.published);
  if (!page) throw httpError(404, 'Page not found');
  res.json(page);
});

function parse(body, pages, id) {
  const title = str(body.title, 120);
  if (!title) throw httpError(400, 'Enter a title');
  const slug = slugify(str(body.slug) || title);
  if (!slug) throw httpError(400, 'Enter a valid URL slug');
  if (RESERVED.has(slug)) throw httpError(400, 'That URL is used by the store. Pick another slug.');
  if (pages.some((p) => p.slug === slug && p.id !== id)) throw httpError(409, 'Another page already uses that URL');
  return {
    title,
    slug,
    body: str(body.body, 30000),
    showInFooter: bool(body.showInFooter),
    published: body.published === undefined ? true : bool(body.published),
    order: int(body.order),
  };
}

router.post('/', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const page = await transact('pages', (pages) => {
    const p = { id: newId(), ...parse(req.body, pages), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    pages.push(p);
    return p;
  });
  await logActivity(req, 'page.create', { type: 'page', id: page.id, label: page.title });
  res.status(201).json(page);
});

router.put('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const page = await transact('pages', (pages) => {
    const p = pages.find((x) => x.id === req.params.id);
    if (!p) throw httpError(404, 'Page not found');
    Object.assign(p, parse(req.body, pages, p.id), { updatedAt: new Date().toISOString() });
    return p;
  });
  await logActivity(req, 'page.update', { type: 'page', id: page.id, label: page.title });
  res.json(page);
});

router.delete('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const removed = await transact('pages', (pages) => {
    const i = pages.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'Page not found');
    return pages.splice(i, 1)[0];
  });
  await logActivity(req, 'page.delete', { type: 'page', id: removed.id, label: removed.title });
  res.json({ ok: true });
});

export default router;
