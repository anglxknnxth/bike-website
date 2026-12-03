import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, downloadFile, formatDate } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { ErrorBox, Spinner } from '../../components/ui';

const KIND = { auto: ['Daily', 'bg-info'], manual: ['Manual', 'bg-primary'], 'before-restore': ['Before restore', 'bg-warning'] };
const kindOf = (name) => Object.keys(KIND).find((k) => name.startsWith(`${k}-`)) || 'manual';
const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function Backups() {
  const { data: backups, error, reload } = useFetch('/api/system/backups');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const b = await api.post('/api/system/backups');
      toast.success(`Backup saved: ${b.name}`);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const restore = async (name) => {
    const typed = prompt(`Restore ${name}?\n\nThis replaces ALL current products, orders, customers and settings with the backup. A safety backup of the current data is made first.\n\nType RESTORE to continue.`);
    if (typed !== 'RESTORE') return;
    setBusy(true);
    try {
      const r = await api.post(`/api/system/backups/${encodeURIComponent(name)}/restore`, { confirm: 'RESTORE' });
      toast.success(`Restored. Safety copy: ${r.safety}`);
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Backups" subtitle="Copies of your store data" actions={<button className="btn-primary btn-sm" onClick={create} disabled={busy}>Back up now</button>} />
      <div className="mb-4 rounded border-l-4 border-[#17a2b8] bg-[var(--admin-surface)] p-4 text-sm shadow-sm">
        <b>How backups work.</b> The store saves one automatic backup per day and keeps the last 14. Each backup holds products,
        categories, orders, customers, coupons, pages and settings. Photos in <code>server/uploads</code> are not included, so copy that
        folder separately. Download a backup now and then and keep it somewhere safe (Google Drive, USB).
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !backups ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr>
                <th className="admin-th">Backup</th>
                <th className="admin-th">Type</th>
                <th className="admin-th">Created</th>
                <th className="admin-th">Size</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => {
                const [label, cls] = KIND[kindOf(b.name)];
                return (
                  <tr key={b.name} className="border-t border-ink-200">
                    <td className="admin-td font-mono text-sm">{b.name}</td>
                    <td className="admin-td"><span className={`badge ${cls}`}>{label}</span></td>
                    <td className="admin-td">{formatDate(b.createdAt)}</td>
                    <td className="admin-td">{size(b.size)}</td>
                    <td className="admin-td whitespace-nowrap text-right">
                      <button className="btn-outline btn-sm mr-1" onClick={() => downloadFile(`/api/system/backups/${encodeURIComponent(b.name)}`, b.name).catch((e) => toast.error(e.message))}>Download</button>
                      <button className="btn-danger btn-sm" disabled={busy} onClick={() => restore(b.name)}>Restore</button>
                    </td>
                  </tr>
                );
              })}
              {!backups.length && (
                <tr><td colSpan={5} className="p-6 text-center text-ink-500">No backups yet. Click "Back up now".</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
