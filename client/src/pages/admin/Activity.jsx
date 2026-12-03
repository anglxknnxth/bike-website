import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, qs } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui';

const TYPES = [
  ['', 'Everything'],
  ['order', 'Orders'],
  ['product', 'Products'],
  ['category', 'Categories'],
  ['coupon', 'Coupons'],
  ['customer', 'Customers'],
  ['settings', 'Site content'],
  ['page', 'Pages'],
  ['media', 'Media'],
  ['user', 'Staff'],
  ['auth', 'Logins'],
  ['backup', 'Backups'],
];
const COLORS = { create: 'bg-success', delete: 'bg-danger', refund: 'bg-danger', login: 'bg-secondary', status: 'bg-info', restore: 'bg-warning' };
const linkFor = (a) =>
  ({ order: `/admin/orders/${a.target.id}`, product: `/admin/products/${a.target.id}`, customer: `/admin/customers/${a.target.id}` })[a.target.type];

export default function Activity() {
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const { data, error, reload, loading } = useFetch(`/api/system/activity${qs({ type, q, limit: 300 })}`);

  return (
    <>
      <PageHeader title="Activity log" subtitle="Who changed what in the admin" />
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by area">
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input className="input max-w-xs" placeholder="Search user, item or details" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Spinner />
      ) : !data.length ? (
        <EmptyState icon="🕑" title="Nothing logged yet" text="Changes made in the admin will show up here." />
      ) : (
        <div className={`card ${loading ? 'opacity-60' : ''}`}>
          {/* AdminLTE-style timeline */}
          <ul className="relative p-5 before:absolute before:bottom-5 before:left-[31px] before:top-5 before:w-1 before:rounded before:bg-ink-200">
            {data.map((a) => {
              const verb = a.action.split('.')[1];
              const to = linkFor(a);
              return (
                <li key={a.id} className="relative mb-4 pl-12">
                  <span className={`absolute left-[19px] top-2 h-7 w-7 rounded-full border-4 border-[var(--admin-surface)] ${COLORS[verb] || 'bg-primary'}`} />
                  <div className="rounded border border-ink-200 bg-[var(--admin-surface)] shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 px-3 py-2">
                      <span>
                        <b className="text-[#007bff]">{a.user}</b> <span className="text-ink-600">{a.action.replace('.', ' ')}</span>{' '}
                        {a.target?.label && (to ? <Link to={to} className="font-semibold hover:underline">{a.target.label}</Link> : <b>{a.target.label}</b>)}
                      </span>
                      <span className="text-sm text-ink-500">{formatDate(a.at)}</span>
                    </div>
                    {a.details && <p className="px-3 py-2 text-sm text-ink-700">{a.details}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
