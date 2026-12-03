import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { read, transact } from './jsonDb.js';
import { newId } from './util.js';

const secret = () => process.env.JWT_SECRET || 'dev-only-secret-change-me';

// Admin roles, most to least powerful.
//  owner:   everything
//  manager: everything except staff accounts, backups and the activity log
//  staff:   orders (view, status, fulfillment, notes) and read-only customers
export const ADMIN_ROLES = ['owner', 'manager', 'staff'];
export const MANAGERS = ['owner', 'manager'];
export const OWNER = ['owner'];

/** Older admin records have no adminRole; the original account is the owner. */
export const adminRoleOf = (user) => (ADMIN_ROLES.includes(user?.adminRole) ? user.adminRole : 'owner');

export function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret(), { expiresIn: '7d' });
}

function bearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

/**
 * Any signed-in admin user. The account is re-read on every request so that
 * disabling a staff member or changing their role takes effect immediately.
 */
export async function requireAdmin(req, res, next) {
  const token = bearer(req);
  if (!token) return res.status(401).json({ error: 'Login required' });
  let payload;
  try {
    payload = jwt.verify(token, secret());
    if (payload.role !== 'admin') throw new Error('not admin');
  } catch {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
  const user = (await read('users')).find((u) => u.id === payload.sub);
  if (!user || user.disabled) return res.status(401).json({ error: 'This admin account is no longer active' });
  req.user = { ...payload, name: user.name, username: user.username, adminRole: adminRoleOf(user) };
  next();
}

/** Use after requireAdmin: allow(...MANAGERS) or allow(...OWNER). */
export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user?.adminRole) ? next() : res.status(403).json({ error: 'Your role does not have access to this' });

/** Customer sessions last 30 days so shoppers stay logged in. */
export function signCustomerToken(customer) {
  return jwt.sign({ sub: customer.id, email: customer.email, role: 'customer' }, secret(), { expiresIn: '30d' });
}

export async function requireCustomer(req, res, next) {
  const token = bearer(req);
  if (!token) return res.status(401).json({ error: 'Please log in to continue' });
  let payload;
  try {
    payload = jwt.verify(token, secret());
    if (payload.role !== 'customer') throw new Error('not customer');
  } catch {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
  const customer = (await read('customers')).find((c) => c.id === payload.sub);
  if (!customer) return res.status(401).json({ error: 'Account not found, please log in again' });
  if (customer.disabled) return res.status(403).json({ error: 'This account has been disabled. Please contact the store.' });
  req.user = payload;
  next();
}

/** Creates the owner account from .env when no users exist yet. */
export async function ensureAdmin() {
  const users = await read('users');
  if (users.length) return;
  const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const email = (process.env.ADMIN_EMAIL || 'admin@padyak.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'admin';
  const hash = await bcrypt.hash(password, 10);
  await transact('users', (list) => {
    list.push({ id: newId(), username, email, name: 'Store Admin', role: 'admin', adminRole: 'owner', passwordHash: hash, createdAt: new Date().toISOString() });
  });
  console.log(`[auth] Admin account created: ${username}`);
}

/** True while an admin still uses the default password "admin". */
export async function usesDefaultPassword(user) {
  return bcrypt.compare('admin', user.passwordHash);
}

export function warnIfInsecure() {
  if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET not set, using an insecure dev secret.');
}
