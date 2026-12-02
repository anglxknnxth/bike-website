// Uses the real sample photos in client/src/assets/images.
// Copies them into server/uploads/<category>/ (so the CMS can manage them like any upload)
// and points products, categories and the homepage at them.
// Safe on live data: it never touches orders, customers or users.
//
//   npm run photos     (from the project root)
import './env.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { read, replace } from './lib/jsonDb.js';
import { UPLOADS_DIR } from './lib/paths.js';
import { defaultHome } from './lib/siteDefaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS_DIR = path.resolve(__dirname, '../client/src/assets/images');
const PREFIX = 'sample-';

const exists = (p) => fs.access(p).then(() => true, () => false);

/** Copies an asset into uploads/<folder>/ and returns its public URL, or null when missing. */
async function place(assetRel, folder, name) {
  const src = path.join(ASSETS_DIR, assetRel);
  if (!(await exists(src))) return null;
  await fs.mkdir(path.join(UPLOADS_DIR, folder), { recursive: true });
  await fs.copyFile(src, path.join(UPLOADS_DIR, folder, name));
  return `/uploads/${folder}/${name}`;
}

async function removeOldSamples(keep) {
  const folders = await fs.readdir(UPLOADS_DIR, { withFileTypes: true }).catch(() => []);
  for (const f of folders) {
    if (!f.isDirectory()) continue;
    for (const file of await fs.readdir(path.join(UPLOADS_DIR, f.name))) {
      const url = `/uploads/${f.name}/${file}`;
      if (file.startsWith(PREFIX) && !keep.has(url)) await fs.unlink(path.join(UPLOADS_DIR, f.name, file));
    }
  }
}

function collect(value, out) {
  if (typeof value === 'string' && value.startsWith('/uploads/')) out.add(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collect(v, out);
  return out;
}

export async function applyPhotos() {
  const [products, categories, settings] = await Promise.all([read('products'), read('categories'), read('settings')]);

  for (const p of products) {
    const c = categories.find((x) => x.id === p.categoryId);
    if (!c) continue;
    const images = [];
    for (let n = 1; n <= 4; n++) {
      const url = await place(`products/${c.slug}/${p.slug}-${n}.jpg`, c.slug, `${PREFIX}${p.slug}-${n}.jpg`);
      if (url) images.push(url);
    }
    // Only replace generated sample art, never photos the admin uploaded.
    if (images.length && p.images.every((u) => u.includes(`/${PREFIX}`))) p.images = images;
  }

  for (const c of categories) {
    const url = await place(`categories/${c.slug}.jpg`, c.slug, `${PREFIX}category-${c.slug}.jpg`);
    if (url && (!c.image || c.image.includes(`/${PREFIX}`))) c.image = url;
  }

  const site = async (file) => place(`site/${file}`, 'site', `${PREFIX}${file}`);
  const isSample = (u) => !u || u.includes(`/${PREFIX}`);
  const home = defaultHome({
    slideRoad: await site('slide-road.jpg'),
    slideAlpine: await site('slide-alpine.jpg'),
    slideSunset: await site('slide-sunset.jpg'),
    services: await site('services.jpg'),
  });
  settings.home = settings.home || {};
  if (!settings.home.slides?.length || settings.home.slides.every((s) => isSample(s.image))) settings.home.slides = home.slides;
  if (!settings.home.rows?.length) settings.home.rows = home.rows;
  if (!settings.home.services || isSample(settings.home.services.image)) settings.home.services = home.services;
  if (!settings.home.newsletter) settings.home.newsletter = home.newsletter;
  if (!settings.announcements?.length) settings.announcements = home.announcements;

  const bannerFiles = ['banner-ebike.jpg', 'banner-trail.jpg'];
  for (const [i, b] of (settings.banners || []).entries()) {
    if (bannerFiles[i] && isSample(b.image)) b.image = (await site(bannerFiles[i])) || b.image;
  }
  if (settings.about && isSample(settings.about.image)) settings.about.image = (await site('about.jpg')) || settings.about.image;
  if (settings.hero && isSample(settings.hero.image)) settings.hero.image = settings.home.slides[0]?.image || settings.hero.image;

  await replace('products', products);
  await replace('categories', categories);
  await replace('settings', settings);
  await removeOldSamples(collect({ products, categories, settings }, new Set()));
  return { products: products.length, categories: categories.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  applyPhotos()
    .then((r) => console.log(`Photos applied to ${r.products} products and ${r.categories} categories. Restart the server if it is running.`))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
