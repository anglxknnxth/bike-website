import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDate, qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { EmptyState, ErrorBox, Spinner, StatusBadge, statusLabel } from '../../components/ui';

const TABS = ['', 'pending', 'paid', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState(params.get('q') || '');
  const { data: orders, loading, error, reload } = useFetch(`/api/orders${qs({ status, q })}`);
  const { price } = useSettings();

  return (
    <>
      <PageHeader title="Orders" subtitle="Orders from the online store" actions={<button className="btn-outline" onClick={reload}>Refresh</button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t || 'all'} onClick={() => setParams(t ? { status: t } : {})} className={`rounded-full px-4 py-1.5 text-sm font-medium ${status === t ? 'bg-ink-900 text-white' : 'bg-white text-ink-600 hover:bg-ink-100'}`}>
            {t ? statusLabel(t) : 'All'}
          </button>
        ))}
      </div>
      <input className="input mb-4 max-w-sm" placeholder="Search order no., name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} />

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !orders ? (
        <Spinner />
      ) : !orders.length ? (
        <EmptyState icon="🧾" title="No orders here" text="Orders appear as soon as a customer starts checkout." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-ink-100 bg-ink-50">
              <tr>
                <th className="admin-th">Order</th>
                <th className="admin-th">Customer</th>
                <th className="admin-th">Date</th>
                <th className="admin-th">Items</th>
                <th className="admin-th">Status</th>
                <th className="admin-th text-right">Total</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-ink-100 ${loading ? 'opacity-60' : ''}`}>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-ink-50/60">
                  <td className="admin-td">
                    <Link to={`/admin/orders/${o.id}`} className="font-mono font-semibold hover:text-brand-600">{o.orderNumber}</Link>
                  </td>
                  <td className="admin-td">
                    <p className="font-medium">{o.customer.name}</p>
                    <p className="text-xs text-ink-400">{o.customer.email}</p>
                  </td>
                  <td className="admin-td text-ink-600">{formatDate(o.createdAt)}</td>
                  <td className="admin-td text-ink-600">{o.items.reduce((s, i) => s + i.qty, 0)}</td>
                  <td className="admin-td"><StatusBadge status={o.status} /></td>
                  <td className="admin-td text-right font-semibold">{price(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
