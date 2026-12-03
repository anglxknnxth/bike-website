// Admin activity log: who changed what, and when. Kept to the latest 5,000 entries.
import { transact } from './jsonDb.js';
import { newId } from './util.js';

const MAX = 5000;

/**
 * logActivity(req, 'product.update', { type: 'product', id, label: 'Bundok Trail 29' }, 'Price 28,500 → 27,000')
 * Never throws: logging must not break the action it records.
 */
export async function logActivity(req, action, target = {}, details = '') {
  try {
    await transact('activity', (list) => {
      list.push({
        id: newId(),
        at: new Date().toISOString(),
        userId: req.user?.sub || null,
        user: req.user?.username || req.user?.email || 'system',
        role: req.user?.adminRole || '',
        action,
        target: { type: target.type || '', id: target.id || '', label: target.label || '' },
        details: String(details || '').slice(0, 500),
        ip: req.ip,
      });
      if (list.length > MAX) list.splice(0, list.length - MAX);
    });
  } catch (err) {
    console.error('[activity] could not log', action, err.message);
  }
}









