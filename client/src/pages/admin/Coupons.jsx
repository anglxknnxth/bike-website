import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import { EmptyState, ErrorBox, Field, Modal, Spinner } from '../../components/ui';

const EMPTY = { code: '', type: 'percent', value: '', description: '', minSubtotal: '', maxUses: '', onePerCustomer: false, startsAt: '', endsAt: '', active: true };
const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function state(c) {
  const now = new Date();
  if (!c.active) return ['Off', 'bg-secondary'];
  if (c.startsAt && new Date(c.startsAt) > now) return ['Scheduled', 'bg-info'];
  if (c.endsAt && new Date(c.endsAt) < now) return ['Expired', 'bg-secondary'];
  if (c.maxUses && c.usedCount >= c.maxUses) return ['Used up', 'bg-warning'];
  return ['Active', 'bg-success'];
}

function CouponForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...initial, startsAt: toLocal(initial?.startsAt), endsAt: toLocal(initial?.endsAt), minSubtotal: initial?.minSubtotal || '', maxUses: initial?.maxUses || '' }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, startsAt: f.startsAt || null, endsAt: f.endsAt || null };
      const saved = initial?.id ? await api.put(`/api/coupons/${initial.id}`, body) : await api.post('/api/coupons', body);
      toast.success(`Coupon ${saved.code} saved`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Code" hint="Customers type this at checkout">
        <input className="input font-mono uppercase" required value={f.code} onChange={set('code')} placeholder="PADYAK10" />
      </Field>
      <Field label="Type">
        <select className="input" value={f.type} onChange={set('type')}>
          <option value="percent">Percent off</option>
          <option value="fixed">Fixed amount off (₱)</option>
          <option value="free_shipping">Free shipping</option>
        </select>
      </Field>
      {f.type !== 'free_shipping' && (
        <Field label={f.type === 'percent' ? 'Percent (%)' : 'Amount (₱)'}>
          <input className="input" type="number" min="1" max={f.type === 'percent' ? 100 : undefined} required value={f.value} onChange={set('value')} />
        </Field>
      )}
      <Field label="Minimum order (₱)" hint="Leave empty for no minimum">
        <input className="input" type="number" min="0" value={f.minSubtotal} onChange={set('minSubtotal')} />
      </Field>
      <Field label="Usage limit" hint="Total uses allowed. Empty = unlimited">
        <input className="input" type="number" min="0" value={f.maxUses} onChange={set('maxUses')} />
      </Field>
      <Field label="Starts">
        <input className="input" type="datetime-local" value={f.startsAt} onChange={set('startsAt')} />
      </Field>
      <Field label="Ends">
        <input className="input" type="datetime-local" value={f.endsAt} onChange={set('endsAt')} />
      </Field>
      <Field label="Internal description" className="sm:col-span-2">
        <input className="input" value={f.description} onChange={set('description')} placeholder="e.g. Facebook giveaway, December" />
      </Field>
      <label className="flex items-center gap-2"><input type="checkbox" checked={f.onePerCustomer} onChange={set('onePerCustomer')} /> One use per customer</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={set('active')} /> Active</label>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save coupon'}</button>
      </div>
    </form>
  );
}

export default function Coupons() {
  const { data: coupons, error, reload } = useFetch('/api/coupons');
  const { price } = useSettings();
  const [editing, setEditing] = useState(null);

  const remove = async (c) => {
    if (!confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api.del(`/api/coupons/${c.id}`);
      toast.success('Coupon deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes for checkout" actions={<button className="btn-primary btn-sm" onClick={() => setEditing({})}>+ New coupon</button>} />
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !coupons ? (
        <Spinner />
      ) : !coupons.length ? (
        <EmptyState icon="🏷️" title="No coupons yet" text="Create a code like PADYAK10 for 10% off, then share it on social media." action={<button className="btn-primary" onClick={() => setEditing({})}>Create a coupon</button>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr>
                <th className="admin-th">Code</th>
                <th className="admin-th">Discount</th>
                <th className="admin-th">Rules</th>
                <th className="admin-th">Used</th>
                <th className="admin-th">Given away</th>
                <th className="admin-th">Status</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const [label, cls] = state(c);
                return (
                  <tr key={c.id} className="border-t border-ink-200 hover:bg-ink-50">
                    <td className="admin-td">
                      <span className="font-mono font-bold">{c.code}</span>
                      {c.description && <p className="text-xs text-ink-500">{c.description}</p>}
                    </td>
                    <td className="admin-td">{c.summary}</td>
                    <td className="admin-td text-sm text-ink-600">
                      {[c.minSubtotal ? `Min ${price(c.minSubtotal)}` : '', c.onePerCustomer ? 'Once per customer' : '', c.endsAt ? `Until ${formatDate(c.endsAt, false)}` : '', c.startsAt ? `From ${formatDate(c.startsAt, false)}` : ''].filter(Boolean).join(' · ') || 'No limits'}
                    </td>
                    <td className="admin-td tabular-nums">{c.usedCount || 0}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                    <td className="admin-td tabular-nums">{price(c.discountGiven || 0)}</td>
                    <td className="admin-td"><span className={`badge ${cls}`}>{label}</span></td>
                    <td className="admin-td whitespace-nowrap text-right">
                      <button className="btn-outline btn-sm mr-1" onClick={() => setEditing(c)}>Edit</button>
                      <button className="btn-danger btn-sm" onClick={() => remove(c)}>Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.code}` : 'New coupon'} wide>
        {editing && <CouponForm initial={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      </Modal>
    </>
  );
}
