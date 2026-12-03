// In-house delivery board: the store's own riders, their run for a day, and a printable run sheet.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useAuth } from '../../context/authContext';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { AdminIcon, PageHeader } from '../../components/admin/adminLayout';
import { ErrorBox, Spinner, StatusBadge } from '../../components/ui';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addr = (a = {}) => [a.line1, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(', ');
const ACTIVE = ['shipped', 'out_for_delivery'];

function RidersManager({ riders, onSaved }) {
  const [list, setList] = useState(riders);
  const [busy, setBusy] = useState(false);
  useEffect(() => setList(riders), [riders]);
  const set = (i, k, v) => setList(list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const save = async () => {
    setBusy(true);
    try {
      onSaved(await api.put('/api/riders', list));
      toast.success('Riders saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card mb-4">
      <div className="flex items-center justify-between border-b border-ink-200 px-5 py-3">
        <h3 className="m-0 text-[1.1rem] font-normal">Riders</h3>
        <span className="text-sm text-ink-500">Only staff can see rider details. Customers see the assigned rider on their order.</span>
      </div>
      <div className="overflow-x-auto p-4">
        <table className="w-full min-w-[640px]">
          <thead>
            <tr>
              <th className="admin-th">Name</th>
              <th className="admin-th">Mobile</th>
              <th className="admin-th">Vehicle</th>
              <th className="admin-th">Plate no.</th>
              <th className="admin-th">Active</th>
              <th className="admin-th" />
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => (
              <tr key={r.id || i} className="border-t border-ink-200">
                <td className="py-1.5 pr-2"><input className="input" aria-label="Rider name" value={r.name} onChange={(e) => set(i, 'name', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input" aria-label="Mobile" placeholder="09XX XXX XXXX" value={r.phone} onChange={(e) => set(i, 'phone', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input" aria-label="Vehicle" placeholder="Motorcycle" value={r.vehicle || ''} onChange={(e) => set(i, 'vehicle', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input" aria-label="Plate number" value={r.plate} onChange={(e) => set(i, 'plate', e.target.value)} /></td>
                <td className="py-1.5 pr-2 text-center"><input type="checkbox" aria-label="Active" checked={r.active !== false} onChange={(e) => set(i, 'active', e.target.checked)} /></td>
                <td className="py-1.5 text-right"><button className="px-2 text-ink-500 hover:text-red-600" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={`Remove ${r.name || 'rider'}`}>✕</button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="py-4 text-center text-ink-500">No riders yet.</td></tr>}
          </tbody>
        </table>
        <div className="mt-3 flex justify-between">
          <button className="btn-outline btn-sm" onClick={() => setList([...list, { name: '', phone: '', vehicle: 'Motorcycle', plate: '', active: true }])}>+ Add rider</button>
          <button className="btn-primary btn-sm" onClick={save} disabled={busy}>{busy ? 'Saving...' : 'Save riders'}</button>
        </div>
      </div>
    </div>
  );
}

export default function Deliveries() {
  const { user } = useAuth();
  const { settings, price } = useSettings();
  const manager = ['owner', 'manager'].includes(user?.adminRole);
  const { data: orders, error, reload } = useFetch('/api/orders');
  const { data: ridersData, setData: setRiders } = useFetch('/api/riders');
  const [date, setDate] = useState(() => ymd(new Date()));
  const [riderId, setRiderId] = useState('');
  const [busy, setBusy] = useState('');
  const [showRiders, setShowRiders] = useState(false);
  const riders = ridersData || [];
  const today = ymd(new Date());

  // Own-delivery orders for the chosen day: due that day, overdue, or active without a date.
  const runs = useMemo(() => {
    const list = (orders || []).filter((o) => o.inHouse && o.status !== 'cancelled');
    const due = list.filter((o) => {
      if (o.status === 'delivered') return (o.deliveredAt || '').slice(0, 10) === date || o.eta === date;
      if (!ACTIVE.includes(o.status)) return false;
      return !o.eta || o.eta <= date;
    });
    const filtered = riderId ? due.filter((o) => (o.rider?.id || '') === (riderId === 'none' ? '' : riderId)) : due;
    const groups = new Map();
    for (const o of filtered.sort((a, b) => (a.etaWindow || '').localeCompare(b.etaWindow || ''))) {
      const key = o.rider?.id || 'none';
      if (!groups.has(key)) groups.set(key, { rider: o.rider || null, orders: [] });
      groups.get(key).orders.push(o);
    }
    return [...groups.values()];
  }, [orders, date, riderId]);

  const waiting = (orders || []).filter((o) => ['paid', 'processing'].includes(o.status));

  const move = async (o, status) => {
    let receivedBy = '';
    if (status === 'delivered') {
      const v = prompt(`Mark ${o.orderNumber} as delivered.\nWho received it? (optional)`, o.customer.name);
      if (v === null) return;
      receivedBy = v;
    }
    setBusy(o.id);
    try {
      await api.patch(`/api/orders/${o.id}`, {
        status,
        receivedBy,
        // keep the current shipping details
        courier: o.courier,
        trackingNumber: o.trackingNumber,
        eta: o.eta || '',
        etaWindow: o.etaWindow || '',
        riderId: o.rider?.id || '',
      });
      toast.success(`${o.orderNumber}: ${status === 'delivered' ? 'Delivered' : 'Out for delivery'}`);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const total = runs.reduce((s, g) => s + g.orders.length, 0);

  return (
    <>
      <PageHeader
        title="Deliveries"
        subtitle="Orders delivered by our own riders"
        actions={
          <>
            <button className="btn-outline btn-sm inline-flex items-center gap-1" onClick={() => window.print()} disabled={!total}>
              <AdminIcon name="print" className="h-4 w-4" /> Print run sheet
            </button>
            {manager && <button className="btn-outline btn-sm" onClick={() => setShowRiders((v) => !v)}>{showRiders ? 'Hide riders' : `Riders (${riders.length})`}</button>}
          </>
        }
      />
      {manager && (showRiders || (ridersData && !riders.length)) && <RidersManager riders={riders} onSaved={setRiders} />}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input type="date" className="input w-auto" value={date} onChange={(e) => setDate(e.target.value || today)} aria-label="Delivery date" />
        {date !== today && <button className="btn-outline btn-sm" onClick={() => setDate(today)}>Today</button>}
        <select className="input w-auto" value={riderId} onChange={(e) => setRiderId(e.target.value)} aria-label="Rider">
          <option value="">All riders</option>
          {riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          <option value="none">Not assigned</option>
        </select>
        <span className="ml-auto text-sm text-ink-600">{total} deliver{total === 1 ? 'y' : 'ies'} · {waiting.length} paid order(s) not yet shipped</span>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !orders ? (
        <Spinner />
      ) : !total ? (
        <div className="card p-8 text-center text-ink-500">
          <p>No own deliveries for {formatDate(`${date}T12:00:00`, false)}.</p>
          <p className="mt-1 text-sm">Open a paid order, set it to <b>Shipped</b> with courier <b>Own delivery</b>, and pick a rider and date.</p>
          {waiting.length > 0 && <Link to="/admin/orders?status=paid" className="btn-primary btn-sm mt-4 inline-block">See {waiting.length} order(s) to ship</Link>}
        </div>
      ) : (
        <div className="print-area">
          <div className="print-only mb-4 hidden">
            <p className="text-xl font-bold">{settings.storeName} · Delivery run sheet</p>
            <p>{formatDate(`${date}T12:00:00`, false)}</p>
          </div>
          {runs.map((g) => (
            <div key={g.rider?.id || 'none'} className="card mb-4 break-inside-avoid">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 px-5 py-3">
                <h3 className="m-0 text-[1.1rem]">
                  {g.rider ? <><b>{g.rider.name}</b> <span className="text-sm text-ink-500">{[g.rider.phone, g.rider.vehicle, g.rider.plate].filter(Boolean).join(' · ')}</span></> : <span className="text-[#dc3545]">No rider assigned</span>}
                </h3>
                <span className="text-sm text-ink-500">{g.orders.length} stop(s)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead>
                    <tr>
                      <th className="admin-th w-8">#</th>
                      <th className="admin-th">Order / time</th>
                      <th className="admin-th">Deliver to</th>
                      <th className="admin-th">Items</th>
                      <th className="admin-th">Status</th>
                      <th className="admin-th no-print" />
                      <th className="admin-th print-only hidden">Received by / signature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.orders.map((o, i) => {
                      const overdue = o.eta && o.eta < date && o.status !== 'delivered';
                      return (
                        <tr key={o.id} className="border-t border-ink-200 align-top">
                          <td className="admin-td text-ink-500">{i + 1}</td>
                          <td className="admin-td">
                            <Link to={`/admin/orders/${o.id}`} className="font-mono text-[#007bff] hover:underline">{o.orderNumber}</Link>
                            <p className="text-sm">{o.etaWindow || 'Any time'}</p>
                            {overdue && <span className="badge bg-danger">Overdue since {formatDate(`${o.eta}T12:00:00`, false)}</span>}
                          </td>
                          <td className="admin-td">
                            <b>{o.customer.name}</b>
                            <p><a href={`tel:${o.customer.phone}`} className="text-[#007bff]">{o.customer.phone}</a></p>
                            <p className="text-sm text-ink-600">{addr(o.customer.address)}</p>
                            {o.notes && <p className="mt-1 rounded bg-[#fff3cd] px-2 py-1 text-xs text-[#856404]">{o.notes}</p>}
                          </td>
                          <td className="admin-td text-sm">
                            {o.items.map((it, k) => (
                              <p key={k}>{it.qty}× {it.name}{[it.color, it.size].filter(Boolean).length ? ` (${[it.color, it.size].filter(Boolean).join(' / ')})` : ''}</p>
                            ))}
                            <p className="text-ink-500">Paid {price(o.total)}</p>
                          </td>
                          <td className="admin-td">
                            <StatusBadge status={o.status} />
                            {o.receivedBy && <p className="mt-1 text-xs text-ink-500">Received by {o.receivedBy}</p>}
                          </td>
                          <td className="admin-td no-print whitespace-nowrap text-right">
                            {o.status === 'shipped' && <button className="btn-outline btn-sm mr-1" disabled={busy === o.id} onClick={() => move(o, 'out_for_delivery')}>Out for delivery</button>}
                            {ACTIVE.includes(o.status) && <button className="btn-primary btn-sm" disabled={busy === o.id} onClick={() => move(o, 'delivered')}>Delivered</button>}
                          </td>
                          <td className="admin-td print-only hidden" style={{ width: 180 }}>&nbsp;</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
