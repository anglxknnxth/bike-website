import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { read, transact } from './jsonDb.js';
import { newId } from './util.js';

const secret = () => process.env.JWT_SECRET || 'dev-only-secret-change-me';

export function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret(), { expiresIn: '7d' });
}

function requireRole(role, loginMessage) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: loginMessage });
    try {
      const payload = jwt.verify(token, secret());
      if (payload.role !== role) throw new Error(`not ${role}`);
      req.user = payload;
      next();
    } catch {
      res.status(401).json({ error: 'Session expired, please log in again' });
    }
  };
}

export const requireAdmin = requireRole('admin', 'Login required');

/** Customer sessions last 30 days so shoppers stay logged in. */
export function signCustomerToken(customer) {
  return jwt.sign({ sub: customer.id, email: customer.email, role: 'customer' }, secret(), { expiresIn: '30d' });
}

export const requireCustomer = requireRole('customer', 'Please log in to continue');

/** Creates the admin account from .env when no users exist yet. */
export async function ensureAdmin() {
  const users = await read('users');
  if (users.length) return;
  const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const email = (process.env.ADMIN_EMAIL || 'admin@padyak.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'admin';
  const hash = await bcrypt.hash(password, 10);
  await transact('users', (list) => {
    list.push({ id: newId(), username, email, name: 'Store Admin', role: 'admin', passwordHash: hash, createdAt: new Date().toISOString() });
  });
  console.log(`[auth] Admin account created: ${username}`);
}

export function warnIfInsecure() {
  if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET not set, using an insecure dev secret.');
}
