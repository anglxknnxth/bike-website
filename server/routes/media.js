import { Router } from 'express';
import { read } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { upload } from '../lib/upload.js';
import { deleteImage, isReferenced, isValidFolder, listFiles, listFolders, parseUrl } from '../lib/files.js';
import { httpError } from '../lib/util.js';

const router = Router();
router.use(requireAdmin, allow(...MANAGERS));

// Lists every subfolder of server/uploads with its files and whether each file is in use.
router.get('/', async (req, res) => {
  const [folders, categories, products, settings] = await Promise.all([listFolders(), read('categories'), read('products'), read('settings')]);
  const settingsJson = JSON.stringify(settings);
  const usage = (url) => {
    const users = products.filter((p) => (p.images || []).includes(url)).map((p) => p.name);
    if (categories.some((c) => c.image === url)) users.push('Category image');
    if (settingsJson.includes(`"${url}"`)) users.push('Site content');
    return users;
  };
  const result = [];
  for (const folder of folders) {
    const cat = categories.find((c) => c.slug === folder);
    const files = (await listFiles(folder)).map((f) => ({ ...f, usedBy: usage(f.url) }));
    result.push({ folder, label: cat ? cat.name : folder === 'site' ? 'Site (logo, hero, banners)' : folder, files });
  }
  res.json(result);
});

// POST /api/media/upload?folder=<category-slug|site>  (multipart field name: "images")
router.post('/upload', upload.array('images', 20), async (req, res) => {
  const folder = String(req.query.folder);
  if (!isValidFolder(folder)) throw httpError(400, 'Choose a valid folder');
  await logActivity(req, 'media.upload', { type: 'media', id: folder, label: folder }, `${(req.files || []).length} file(s)`);
  res.status(201).json((req.files || []).map((f) => ({ name: f.filename, url: `/uploads/${folder}/${f.filename}`, size: f.size })));
});

router.delete('/', async (req, res) => {
  const url = String(req.query.url || '');
  if (!parseUrl(url)) throw httpError(400, 'Invalid file');
  if (req.query.force !== '1' && (await isReferenced(url))) {
    throw httpError(409, 'This image is still used. Remove it from the product or page first.');
  }
  if (!(await deleteImage(url))) throw httpError(404, 'File not found');
  await logActivity(req, 'media.delete', { type: 'media', id: url, label: url });
  res.json({ ok: true });
});

export default router;
