// Tiny JSON-file database.
// - Each collection is one file in server/data/<name>.json
// - Reads are cached in memory
// - Writes are serialized per collection and atomic (write temp file, then rename)
import fs from 'fs/promises';
import path from 'path';
import { DATA_DIR } from './paths.js';

const DEFAULTS = { settings: {} };
const cache = new Map();
const locks = new Map();

const fileOf = (name) => path.join(DATA_DIR, `${name}.json`);
const clone = (v) => structuredClone(v);

async function load(name) {
  if (cache.has(name)) return cache.get(name);
  let data;
  try {
    data = JSON.parse(await fs.readFile(fileOf(name), 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    data = clone(DEFAULTS[name] ?? []);
  }
  cache.set(name, data);
  return data;
}

async function persist(name, data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const file = fileOf(name);
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
  // Windows can briefly lock files (antivirus/indexer), so retry the rename a few times.
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(tmp, file);
      break;
    } catch (err) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
    }
  }
  cache.set(name, data);
}

/** Returns a deep copy of the collection (safe to mutate). */
export async function read(name) {
  return clone(await load(name));
}

/**
 * Serialized read-modify-write. fn receives a mutable deep copy of the data and
 * mutates it in place. The copy is saved only if fn does not throw.
 * Resolves with whatever fn returns.
 */
export function transact(name, fn) {
  const prev = locks.get(name) || Promise.resolve();
  const run = prev.then(async () => {
    const data = clone(await load(name));
    const result = await fn(data);
    await persist(name, data);
    return result;
  });
  locks.set(name, run.catch(() => {}));
  return run;
}

/** Replace a whole collection (used by the seeder). */
export function replace(name, data) {
  const prev = locks.get(name) || Promise.resolve();
  const run = prev.then(() => persist(name, clone(data)));
  locks.set(name, run.catch(() => {}));
  return run;
}
