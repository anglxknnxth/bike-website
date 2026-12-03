import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { AdminIcon, PageHeader } from '../../components/admin/adminLayout';
import { AreaChart, BarChart, DataTable } from '../../components/admin/charts';
import { ErrorBox, Img, Spinner, statusLabel } from '../../components/ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS_BADGE = { pending: 'bg-warning', paid: 'bg-success', processing: 'bg-info', shipped: 'bg-primary', out_for_delivery: 'bg-primary', delivered: 'bg-secondary', cancelled: 'bg-danger' };

/** AdminLTE "small box": colored tile with big number, faded icon and a More info footer. */
function SmallBox({ color, value, label, icon, to }) {
  return (
    <div className={`group relative overflow-hidden rounded shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)] ${color}`}>
      <div className="relative z-10 p-2.5">
        <h3 className="m-0 whitespace-nowrap p-0 text-[2.2rem] font-bold leading-tight tabular-nums">{value}</h3>
        <p className="mb-2.5 text-[1rem]">{label}</p>
      </div>
      <div className="absolute right-3.5 top-3 z-0 opacity-15 transition-transform duration-300 group-hover:scale-110">
        <AdminIcon name={icon} className="h-[70px] w-[70px]" strokeWidth={1.6} />
      </div>
      <Link to={to} className="relative z-10 flex items-center justify-center gap-1 bg-black/10 py-[3px] text-center text-[0.95rem] opacity-90 hover:bg-black/15 hover:opacity-100">
        More info <AdminIcon name="arrow" className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

/** AdminLTE card with header, title and collapse/remove tools. */
function Card({ title, icon, tools, children, footer, outline = false, bodyClass = 'p-5' }) {
  const [collapsed, setCollapsed] = useState(false);
  const [removed, setRemoved] = useState(false);
  if (removed) return null;
  return (
    <div className={`card mb-4 ${outline ? 'card-outline' : ''}`}>
      <div className="flex items-center justify-between gap-2 border-b border-ink-200 px-5 py-3">
        <h3 className="m-0 flex items-center gap-2 text-[1.1rem] font-normal">
          {icon && <AdminIcon name={icon} className="h-[1.1rem] w-[1.1rem]" />}
          {title}
        </h3>
        <div className="flex items-center gap-1">
          {tools}
          <button className="px-2 text-ink-500 hover:text-ink-800" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand' : 'Collapse'} title={collapsed ? 'Expand' : 'Collapse'}>
            {collapsed ? '+' : '−'}
          </button>
          <button className="px-2 text-ink-500 hover:text-ink-800" onClick={() => setRemoved(true)} aria-label="Remove" title="Remove">✕</button>
        </div>
      </div>
      {!collapsed && (
        <>
          <div className={bodyClass}>{children}</div>
          {footer && <div className="border-t border-ink-200 px-5 py-3">{footer}</div>}
        </>
      )}
    </div>
  );
}

function Pills({ options, value, onChange }) {
  return (
    <ul className="flex gap-1">
      {options.map(([v, label]) => (
        <li key={v}>
          <button onClick={() => onChange(v)} className={`rounded px-3 py-1 text-[0.95rem] ${value === v ? 'bg-[#007bff] text-white' : 'text-[#007bff] hover:bg-ink-100'}`} aria-pressed={value === v}>
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ProgressGroup({ label, value, max, color, display }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="mb-4">
      <div className="flex justify-between text-[1rem]">
        <span>{label}</span>
        <span>
          <b>{display ? display(value) : value}</b>/{display ? display(max) : max}
        </span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded bg-ink-100">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch('/api/orders/stats');
  const { data: products } = useFetch('/api/products/admin/all?sort=newest');
  const { price } = useSettings();
  const [view, setView] = useState('monthly');
  const [target, setTarget] = useState(() => Number(localStorage.getItem('admin_target')) || 150000);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const months = data.months.map((m) => {
    const [y, mo] = m.month.split('-').map(Number);
    return { label: `${MONTHS[mo - 1]} ${y}`, short: MONTHS[mo - 1], value: m.revenue };
  });
  const days = data.days.map((d) => {
    const dt = new Date(`${d.date}T00:00:00`);
    return { label: formatDate(dt.toISOString(), false), short: `${MONTHS[dt.getMonth()]} ${dt.getDate()}`, value: d.revenue };
  });
  const toFulfill = (data.byStatus.paid || 0) + (data.byStatus.processing || 0);
  const delivered = data.byStatus.delivered || 0;
  const shipped = (data.byStatus.shipped || 0) + (data.byStatus.out_for_delivery || 0) + delivered;
  const rows = view === 'monthly' ? months : days;

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="px-2">
        {/* Small boxes */}
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SmallBox color="bg-info" value={data.month.orders} label="New Orders this month" icon="cart" to="/admin/orders" />
          <SmallBox color="bg-success" value={price(data.month.revenue)} label="Revenue this month" icon="dashboard" to="/admin/orders?status=paid" />
          <SmallBox color="bg-warning" value={data.customerCount} label="Registered Customers" icon="customers" to="/admin/customers" />
          <SmallBox color="bg-danger" value={data.lowStock.length} label="Low stock products" icon="products" to="/admin/products" />
        </div>

        <div className="grid grid-cols-1 gap-x-4 xl:grid-cols-12">
          {/* Left column */}
          <section className="xl:col-span-7">
            <Card
              title="Sales"
              icon="dashboard"
              outline
              tools={<Pills options={[['monthly', 'Monthly'], ['daily', 'Daily'], ['table', 'Table']]} value={view} onChange={setView} />}
            >
              {view === 'monthly' && <BarChart data={months} height={280} format={price} seriesName="Revenue" />}
              {view === 'daily' && <AreaChart data={days} height={280} format={price} seriesName="Revenue" />}
              {view === 'table' && <DataTable labelHead="Month" valueHead="Revenue" rows={[...months].reverse().map((m) => ({ label: m.label, display: price(m.value) }))} />}
              <p className="mt-2 text-center text-sm text-ink-500">
                {view === 'daily' ? 'Paid revenue per day, last 30 days' : 'Paid revenue per month, last 12 months'}
                {view !== 'table' && rows.length > 0 && ` · Total ${price(rows.reduce((s, r) => s + r.value, 0))}`}
              </p>
            </Card>

            <Card
              title="Latest Orders"
              bodyClass="p-0"
              footer={
                <div className="flex justify-between">
                  <Link to="/admin/products/new" className="btn-primary btn-sm">Add New Product</Link>
                  <Link to="/admin/orders" className="btn-outline btn-sm">View All Orders</Link>
                </div>
              }
            >
              {data.recent.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px]">
                    <thead>
                      <tr>
                        <th className="admin-th">Order ID</th>
                        <th className="admin-th">Item</th>
                        <th className="admin-th">Status</th>
                        <th className="admin-th text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent.map((o) => (
                        <tr key={o.id} className="border-t border-ink-200 hover:bg-ink-50">
                          <td className="admin-td"><Link to={`/admin/orders/${o.id}`} className="font-mono text-[#007bff] hover:underline">{o.orderNumber}</Link></td>
                          <td className="admin-td">{o.items[0]?.name}{o.items.length > 1 ? ` +${o.items.length - 1}` : ''}</td>
                          <td className="admin-td"><span className={`badge ${STATUS_BADGE[o.status] || 'bg-secondary'}`}>{statusLabel(o.status)}</span></td>
                          <td className="admin-td text-right tabular-nums">{price(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="p-8 text-center text-ink-500">No orders yet.</p>
              )}
            </Card>
          </section>

          {/* Right column */}
          <section className="xl:col-span-5">
            <Card
              title="Goal Completion"
              icon="clock"
              tools={
                <label className="flex items-center gap-1 text-sm text-ink-500">
                  Target
                  <input
                    type="number"
                    min="0"
                    className="w-28 rounded border border-ink-300 bg-transparent px-2 py-0.5 text-right text-sm text-ink-900"
                    value={target}
                    aria-label="Monthly revenue target"
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      setTarget(v);
                      localStorage.setItem('admin_target', String(v));
                    }}
                  />
                </label>
              }
            >
              <ProgressGroup label="Monthly revenue target" value={data.month.revenue} max={target} color="bg-primary" display={price} />
              <ProgressGroup label="Orders paid" value={data.paidOrders} max={Math.max(data.totalOrders, 1)} color="bg-danger" />
              <ProgressGroup label="Orders shipped" value={shipped} max={Math.max(data.paidOrders, 1)} color="bg-success" />
              <ProgressGroup label="Orders delivered" value={delivered} max={Math.max(data.paidOrders, 1)} color="bg-warning" />
              <div className="mt-5 grid grid-cols-3 border-t border-ink-200 pt-4 text-center">
                {[
                  ['Total revenue', price(data.revenue)],
                  ['To fulfill', toFulfill],
                  ['Subscribers', data.subscriberCount],
                ].map(([l, v]) => (
                  <div key={l} className="border-r border-ink-200 last:border-0">
                    <h5 className="text-[1.1rem] font-bold tabular-nums">{v}</h5>
                    <span className="text-[0.8rem] uppercase text-ink-500">{l}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              title="Recently Added Products"
              bodyClass="p-0"
              footer={<Link to="/admin/products" className="block text-center text-[#007bff] hover:underline">View All Products</Link>}
            >
              <ul>
                {(products || []).slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-ink-200 px-5 py-2.5 last:border-0">
                    <Img src={p.images?.[0]} alt="" className="h-[50px] w-[50px] shrink-0 rounded object-cover" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/admin/products/${p.id}`} className="flex items-center justify-between gap-2 font-semibold hover:text-[#007bff]">
                        <span className="truncate">{p.name}</span>
                        <span className={`badge ${p.stock <= 3 ? 'bg-warning' : 'bg-info'}`}>{price(p.price)}</span>
                      </Link>
                      <span className="block truncate text-sm text-ink-500">{p.shortDescription || p.category?.name}</span>
                    </div>
                  </li>
                ))}
                {!products && <Spinner className="py-6" />}
              </ul>
            </Card>
          </section>
        </div>
      </div>
    </>
  );
}
