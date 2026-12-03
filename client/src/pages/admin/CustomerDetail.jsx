import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { ErrorBox, Spinner, StatusBadge } from '../../components/ui';

function InfoBox({ color, label, value }) {
  return (
    <div className="card flex items-center gap-3 p-3">
      <span className={`flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded text-2xl ${color}`}>●</span>
      <span>
        <span className="block text-sm text-ink-600">{label}</span>
        <span className="block text-lg font-bold tabular-nums">{value}</span>
      </span>
    </div>
  );
}

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { price } = useSettings();
  const { data: c, error, reload, setData } = useFetch(`/api/customers/${id}`);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const manager = ['owner', 'manager'].includes(user?.adminRole);

  useEffect(() => {
    if (c) setNote(c.note || '');
  }, [c]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!c) return <Spinner />;

  const save = async (patch, msg) => {
    setBusy(true);
    try {
      const next = await api.patch(`/api/customers/${id}`, patch);
      setData({ ...c, ...next });
      toast.success(msg);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const a = c.address || {};

  return (
    <>
      <PageHeader title={c.name} subtitle={c.email} actions={<Link to="/admin/customers" className="btn-outline btn-sm">← All customers</Link>} />
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InfoBox color="bg-info" label="Orders" value={c.orderCount} />
        <InfoBox color="bg-success" label="Total spent" value={price(c.totalSpent)} />
        <InfoBox color="bg-warning" label="Average order" value={price(c.averageOrder)} />
        <InfoBox color="bg-secondary" label="Customer since" value={formatDate(c.createdAt, false)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <div className="card card-outline">
            <div className="p-5 text-center">
              <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-ink-300 bg-[#6c757d] text-3xl font-light text-white">
                {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
              </span>
              <h3 className="mt-3 text-[1.3rem]">{c.name}</h3>
              <p className="text-ink-500">{c.disabled ? <span className="badge bg-danger">Account disabled</span> : 'Active customer'}</p>
            </div>
            <ul className="border-t border-ink-200 text-sm">
              <li className="flex justify-between border-b border-ink-200 px-5 py-2.5"><b>Email</b><a href={`mailto:${c.email}`} className="text-[#007bff]">{c.email}</a></li>
              <li className="flex justify-between border-b border-ink-200 px-5 py-2.5"><b>Phone</b><span>{c.phone || '–'}</span></li>
              <li className="border-b border-ink-200 px-5 py-2.5">
                <b>Address</b>
                <p className="text-ink-600">{[a.line1, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(', ') || 'No saved address'}</p>
              </li>
              <li className="flex justify-between px-5 py-2.5"><b>Last order</b><span>{c.lastOrderAt ? formatDate(c.lastOrderAt, false) : '–'}</span></li>
            </ul>
            {manager && (
              <div className="border-t border-ink-200 p-5">
                <button
                  className={`w-full ${c.disabled ? 'btn-primary' : 'btn-danger'}`}
                  disabled={busy}
                  onClick={() => {
                    if (!c.disabled && !confirm(`Disable ${c.name}? They will not be able to log in or check out.`)) return;
                    save({ disabled: !c.disabled }, c.disabled ? 'Account enabled' : 'Account disabled');
                  }}
                >
                  {c.disabled ? 'Enable account' : 'Disable account'}
                </button>
              </div>
            )}
          </div>
          {manager && (
            <div className="card p-5">
              <label className="label" htmlFor="cnote">Private note</label>
              <textarea id="cnote" className="input min-h-24" placeholder="Only staff can see this" value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn-primary btn-sm mt-3" disabled={busy || note === (c.note || '')} onClick={() => save({ note }, 'Note saved')}>Save note</button>
            </div>
          )}
        </div>
        <div className="card">
          <div className="border-b border-ink-200 px-5 py-3"><h3 className="m-0 text-[1.1rem] font-normal">Order history</h3></div>
          {c.orders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th className="admin-th">Order</th>
                    <th className="admin-th">Date</th>
                    <th className="admin-th">Items</th>
                    <th className="admin-th">Status</th>
                    <th className="admin-th text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {c.orders.map((o) => (
                    <tr key={o.id} className="border-t border-ink-200 hover:bg-ink-50">
                      <td className="admin-td"><Link to={`/admin/orders/${o.id}`} className="font-mono text-[#007bff] hover:underline">{o.orderNumber}</Link></td>
                      <td className="admin-td">{formatDate(o.createdAt)}</td>
                      <td className="admin-td">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</td>
                      <td className="admin-td"><StatusBadge status={o.status} /></td>
                      <td className="admin-td text-right tabular-nums">{price(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-8 text-center text-ink-500">No orders yet.</p>
          )}
        </div>
      </div>
    </>
  );
}
