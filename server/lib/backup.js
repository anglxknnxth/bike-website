// Backups of the JSON database. Each backup is one JSON file holding every
// collection: server/backups/<name>.json. Images in uploads/ are not included.
import fs from 'fs/promises';
import path from 'path';
import { read, replace } from './jsonDb.js';
import { DATA_DIR, SERVER_DIR } from './paths.js';

export const BACKUP_DIR = path.join(SERVER_DIR, 'backups');
const KEEP_AUTO = 14;
const NAME_RE = /^[a-z0-9-]+\.json$/;

async function collectionNames() {
  const files = await fs.readdir(DATA_DIR).catch(() => []);
  return files.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');

export async function createBackup(kind = 'manual') {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const collections = {};
  for (const name of await collectionNames()) collections[name] = await read(name);
  const file = `${kind}-${stamp()}.json`;
  await fs.writeFile(path.join(BACKUP_DIR, file), JSON.stringify({ createdAt: new Date().toISOString(), kind, collections }), 'utf8');
  if (kind === 'auto') await pruneAuto();
  return file;
}

async function pruneAuto() {
  const autos = (await listBackups()).filter((b) => b.name.startsWith('auto-'));
  for (const b of autos.slice(KEEP_AUTO)) await fs.unlink(path.join(BACKUP_DIR, b.name)).catch(() => {});
}

export async function listBackups() {
  const files = (await fs.readdir(BACKUP_DIR).catch(() => [])).filter((f) => NAME_RE.test(f));
  const out = [];
  for (const name of files) {
    const st = await fs.stat(path.join(BACKUP_DIR, name));
    out.push({ name, size: st.size, createdAt: st.mtime.toISOString() });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function backupPath(name) {
  if (!NAME_RE.test(name)) return null;
  return path.join(BACKUP_DIR, name);
}

/** Restores every collection in the backup. A safety backup of the current data is taken first. */
export async function restoreBackup(name) {
  const file = backupPath(name);
  if (!file) throw Object.assign(new Error('Invalid backup name'), { status: 400 });
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  if (!data?.collections || typeof data.collections !== 'object') throw Object.assign(new Error('Not a valid backup file'), { status: 400 });
  const safety = await createBackup('before-restore');
  for (const [collection, value] of Object.entries(data.collections)) {
    if (/^[a-z]+$/.test(collection)) await replace(collection, value);
  }
  return { restored: Object.keys(data.collections), safety };
}

/** Makes one automatic backup per day while the server runs. */
export function scheduleDailyBackups() {
  const tick = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const hasToday = (await listBackups()).some((b) => b.name.startsWith(`auto-${today}`));
    if (!hasToday) {
      const file = await createBackup('auto');
      console.log(`[backup] Daily backup saved: ${file}`);
    }
  };
  tick().catch((err) => console.error('[backup]', err.message));
  setInterval(() => tick().catch((err) => console.error('[backup]', err.message)), 60 * 60 * 1000).unref();
}

