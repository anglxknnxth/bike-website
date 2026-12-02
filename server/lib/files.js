// Image files live in server/uploads/<folder>/<file>.
// <folder> is a category slug (mountain-bikes, road-bikes, ...) or "site" for logo/hero/banners.
import fs from 'fs/promises';
import path from 'path';
import { UPLOADS_DIR } from './paths.js';
import { read } from './jsonDb.js';

export const SITE_FOLDER = 'site';
const FOLDER_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

export const isValidFolder = (f) => typeof f === 'string' && FOLDER_RE.test(f);

export function parseUrl(url) {
  const m = /^\/uploads\/([a-z0-9-]+)\/([^/\\]+)$/.exec(url || '');
  if (!m || !isValidFolder(m[1]) || m[2].startsWith('.')) return null;
  return { folder: m[1], file: m[2] };
}

export function urlToPath(url) {
  const p = parseUrl(url);
  if (!p) return null;
  const full = path.join(UPLOADS_DIR, p.folder, p.file);
  return full.startsWith(UPLOADS_DIR + path.sep) ? full : null;
}

export async function ensureFolder(folder) {
  if (!isValidFolder(folder)) throw new Error(`Invalid folder "${folder}"`);
  await fs.mkdir(path.join(UPLOADS_DIR, folder), { recursive: true });
}

const exists = (p) => fs.access(p).then(() => true, () => false);

/** Moves an uploaded image into another folder. Returns the new URL (or the old one if nothing moved). */
export async function moveImage(url, folder) {
  const p = parseUrl(url);
  if (!p || p.folder === folder) return url;
  const src = path.join(UPLOADS_DIR, p.folder, p.file);
  if (!(await exists(src))) return url;
  await ensureFolder(folder);
  const ext = path.extname(p.file);
  const base = path.basename(p.file, ext);
  let name = p.file;
  for (let i = 2; await exists(path.join(UPLOADS_DIR, folder, name)); i++) name = `${base}-${i}${ext}`;
  await fs.rename(src, path.join(UPLOADS_DIR, folder, name));
  return `/uploads/${folder}/${name}`;
}

/** Copies an image into another folder (used when the original is still used elsewhere). */
export async function copyImage(url, folder) {
  const p = parseUrl(url);
  if (!p || p.folder === folder) return url;
  const src = path.join(UPLOADS_DIR, p.folder, p.file);
  if (!(await exists(src))) return url;
  await ensureFolder(folder);
  const ext = path.extname(p.file);
  const base = path.basename(p.file, ext);
  let name = p.file;
  for (let i = 2; await exists(path.join(UPLOADS_DIR, folder, name)); i++) name = `${base}-${i}${ext}`;
  await fs.copyFile(src, path.join(UPLOADS_DIR, folder, name));
  return `/uploads/${folder}/${name}`;
}

/** Puts an image into `folder`: moves it if nothing else uses it, otherwise copies it. */
export async function placeImage(url, folder, opts) {
  const p = parseUrl(url);
  if (!p || p.folder === folder) return url;
  return (await isReferenced(url, opts)) ? copyImage(url, folder) : moveImage(url, folder);
}

export async function deleteImage(url) {
  const full = urlToPath(url);
  if (!full) return false;
  try {
    await fs.unlink(full);
    return true;
  } catch {
    return false;
  }
}

/** True if any product, category or the site settings still use this URL. */
export async function isReferenced(url, { ignoreProductId } = {}) {
  const [products, categories, settings] = await Promise.all([read('products'), read('categories'), read('settings')]);
  if (products.some((p) => p.id !== ignoreProductId && (p.images || []).includes(url))) return true;
  if (categories.some((c) => c.image === url)) return true;
  return JSON.stringify(settings).includes(`"${url}"`);
}

/** Deletes images that nothing references anymore. */
export async function deleteIfUnused(urls, opts) {
  for (const url of urls) {
    if (!(await isReferenced(url, opts))) await deleteImage(url);
  }
}

export async function listFolders() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const entries = await fs.readdir(UPLOADS_DIR, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory() && isValidFolder(e.name)).map((e) => e.name).sort();
}

export async function listFiles(folder) {
  const dir = path.join(UPLOADS_DIR, folder);
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const e of entries) {
    if (!e.isFile() || e.name.startsWith('.')) continue;
    const stat = await fs.stat(path.join(dir, e.name));
    files.push({ name: e.name, url: `/uploads/${folder}/${e.name}`, size: stat.size, modified: stat.mtime });
  }
  return files.sort((a, b) => b.modified - a.modified);
}

export async function renameFolder(from, to) {
  const src = path.join(UPLOADS_DIR, from);
  const dest = path.join(UPLOADS_DIR, to);
  if (!(await exists(src))) return ensureFolder(to);
  if (await exists(dest)) {
    // Merge: move each file over, then remove the old folder.
    for (const f of await fs.readdir(src)) await moveImage(`/uploads/${from}/${f}`, to);
    await fs.rmdir(src).catch(() => {});
  } else {
    await fs.rename(src, dest);
  }
}

export async function removeFolderIfEmpty(folder) {
  const dir = path.join(UPLOADS_DIR, folder);
  const files = await fs.readdir(dir).catch(() => null);
  if (files && files.length === 0) await fs.rmdir(dir).catch(() => {});
}
