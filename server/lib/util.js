import { customAlphabet } from 'nanoid';

export const newId = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12);
const orderSuffix = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 5);

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/ñ/g, 'n')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function uniqueSlug(base, taken) {
  const root = slugify(base) || 'item';
  let slug = root;
  for (let i = 2; taken.has(slug); i++) slug = `${root}-${i}`;
  return slug;
}

export function orderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `PB-${ymd}-${orderSuffix()}`;
}

export const str = (v, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const num = (v, fallback = 0) => {
  const n = Number(v);
  return v !== '' && v !== null && Number.isFinite(n) ? n : fallback;
};
export const money = (v) => Math.max(0, Math.round(num(v) * 100) / 100);
export const int = (v, fallback = 0) => Math.max(0, Math.floor(num(v, fallback)));
export const bool = (v) => v === true || v === 'true' || v === 1 || v === '1';

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
