import { Link } from 'react-router-dom';
import { formatDate } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { ErrorBox, Spinner, StatusBadge, statusLabel } from '../../components/ui';

function Stat({ label, value, hint, to }) {
  const body = (
    <div className="card h-full p-5 transition hover:border-ink-300">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch('/api/orders/stats');
  const { price } = useSettings();

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="How the store is doing" actions={<Link to="/admin/products/new" className="btn-primary">+ Add product</Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue (paid orders)" value={price(data.revenue)} />
        <Stat label="Paid orders" value={data.paidOrders} hint={`${data.totalOrders} orders in total`} to="/admin/orders" />
        <Stat label="To fulfill" value={(data.byStatus.paid || 0) + (data.byStatus.processing || 0)} hint="Paid or processing" to="/admin/orders?status=paid" />
        <Stat label="Products" value={data.activeProducts} hint={`${data.productCount - data.activeProducts} hidden`} to="/admin/products" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <h2 className="font-bold">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm font-semibold text-brand-600">View all</Link>
          </div>
          {data.recent.length ? (
            <ul className="divide-y divide-ink-100">
              {data.recent.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-ink-50">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-semibold">{o.orderNumber}</p>
                      <p className="truncate text-xs text-ink-500">{o.customer.name} · {formatDate(o.createdAt)}</p>
                    </div>
                    <StatusBadge status={o.status} />
                    <span className="w-28 text-right text-sm font-semibold">{price(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-ink-500">No orders yet. They will show up here once customers check out.</p>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-bold">Orders by status</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {Object.entries(data.byStatus).map(([s, n]) => (
                <li key={s}>
                  <Link to={`/admin/orders?status=${s}`} className="flex justify-between hover:text-brand-600">
                    <span className="text-ink-600">{statusLabel(s)}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Low stock</h2>
            {data.lowStock.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {data.lowStock.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/products/${p.id}`} className="flex justify-between gap-3 hover:text-brand-600">
                      <span className="truncate">{p.name}</span>
                      <span className={`font-semibold ${p.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>{p.stock}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-500">Everything is well stocked.</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
