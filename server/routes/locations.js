// Philippine provinces, cities/municipalities and barangays for address dropdowns.
// Data comes from the public PSGC API (https://psgc.gitlab.io/api/) and is cached
// on disk, so each list is only downloaded once and keeps working if the API is down.
import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { SERVER_DIR } from '../lib/paths.js';
import { httpError } from '../lib/util.js';

const router = Router();
const API = 'https://psgc.gitlab.io/api';
const CACHE_DIR = path.join(SERVER_DIR, 'cache', 'psgc');
const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // refresh monthly
const NCR = '130000000'; // Metro Manila is a region with no province
const memory = new Map();
const inflight = new Map();

async function cached(key, url) {
  if (memory.has(key)) return memory.get(key);
  if (inflight.has(key)) return inflight.get(key);
  const file = path.join(CACHE_DIR, `${key}.json`);
  const job = (async () => {
    let stale = null;
    try {
      const st = await fs.stat(file);
      const data = JSON.parse(await fs.readFile(file, 'utf8'));
      if (Date.now() - st.mtimeMs < MAX_AGE) return data;
      stale = data;
    } catch {
      /* not cached yet */
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'BikeShop/1.0' } });
      if (!res.ok) throw new Error(`PSGC ${res.status}`);
      const data = await res.json();
      await fs.mkdir(CACHE_DIR, { recursive: true });
      await fs.writeFile(file, JSON.stringify(data));
      return data;
    } catch (err) {
      if (stale) return stale;
      console.error('[locations]', url, err.message);
      throw httpError(503, 'Address list is not available right now. Please type your address instead.');
    }
  })();
  inflight.set(key, job);
  try {
    const data = await job;
    memory.set(key, data);
    return data;
  } finally {
    inflight.delete(key);
  }
}

const code = (v) => {
  const s = String(v || '');
  if (!/^\d{9}$/.test(s)) throw httpError(400, 'Invalid location code');
  return s;
};
const byName = (a, b) => a.name.localeCompare(b.name);
// "City of Antipolo" reads better as "Antipolo City" in a dropdown.
const niceCity = (name) => name.replace(/^City of (.+)$/, '$1 City');

router.get('/provinces', async (req, res) => {
  const provinces = await cached('provinces', `${API}/provinces/`);
  const list = provinces.map((p) => ({ code: p.code, name: p.name, islandGroup: p.islandGroupCode }));
  list.push({ code: NCR, name: 'Metro Manila', islandGroup: 'luzon' });
  res.set('Cache-Control', 'public, max-age=86400').json(list.sort(byName));
});

router.get('/cities', async (req, res) => {
  const province = code(req.query.province);
  const url = province === NCR ? `${API}/regions/${NCR}/cities-municipalities/` : `${API}/provinces/${province}/cities-municipalities/`;
  const cities = await cached(`cities-${province}`, url);
  res.set('Cache-Control', 'public, max-age=86400').json(cities.map((c) => ({ code: c.code, name: niceCity(c.name), isCity: Boolean(c.isCity) })).sort(byName));
});

router.get('/barangays', async (req, res) => {
  const city = code(req.query.city);
  const barangays = await cached(`barangays-${city}`, `${API}/cities-municipalities/${city}/barangays/`);
  res.set('Cache-Control', 'public, max-age=86400').json(barangays.map((b) => ({ code: b.code, name: b.name })).sort(byName));
});

export default router;
