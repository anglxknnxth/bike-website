// Reports, one page per report (sidebar: REPORTS > Sales overview, Best sellers, ...).
// The date range is shared between the report pages for this browser session.
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { downloadFile, formatDate, qs } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import { AreaChart, DataTable } from '../../components/admin/charts';
import { ErrorBox, Img, Spinner } from '../../components/ui';

export const REPORT_PAGES = [
  { id: 'sales', label: 'Sales overview', icon: 'chart', title: 'Sales overview' },
  { id: 'products', label: 'Best sellers', icon: 'products', title: 'Best-selling products' },
  { id: 'categories', label: 'By category', icon: 'categories', title: 'Sales by category' },
  { id: 'customers', label: 'Top customers', icon: 'customers', title: 'Top customers' },
  { id: 'coupons', label: 'Coupon usage', icon: 'tag', title: 'Coupon usage' },
  { id: 'exports', label: 'Exports', icon: 'download', title: 'Export data (CSV)' },
];

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const PRESETS = [
  ['today', 'Today', () => [new Date(), new Date()]],
  ['7d', 'Last 7 days', () => [daysAgo(6), new Date()]],
  ['30d', 'Last 30 days', () => [daysAgo(29), new Date()]],
  ['90d', 'Last 90 days', () => [daysAgo(89), new Date()]],
  ['month', 'This month', () => [new Date(new Date().getFullYear(), new Date().getMonth(), 1), new Date()]],
  ['year', 'This year', () => [new Date(new Date().getFullYear(), 0, 1), new Date()]],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RANGE_KEY = 'admin_report_range';

function useReportRange() {
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(RANGE_KEY)) || {};
    } catch {
      return {};
    }
  })();
  const [preset, setPreset] = useState(saved.preset || '30d');
  const [custom, setCustom] = useState(saved.custom || { from: ymd(daysAgo(29)), to: ymd(new Date()) });
  useEffect(() => {
    sessionStorage.setItem(RANGE_KEY, JSON.stringify({ preset, custom }));
  }, [preset, custom]);
  const range = useMemo(() => {
    if (preset === 'custom') return custom;
    const [f, t] = (PRESETS.find((p) => p[0] === preset) || PRESETS[2])[2]();
    return { from: ymd(f), to: ymd(t) };
  }, [preset, custom]);
  return { preset, setPreset, custom, setCustom, range };
}

function RangeFilter({ preset, setPreset, custom, setCustom }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap rounded border border-ink-300 bg-white">
        {PRESETS.map(([id, label]) => (
          <button key={id} onClick={() => setPreset(id)} className={`border-r border-ink-300 px-3 py-1.5 text-sm last:border-0 ${preset === id ? 'bg-[#007bff] text-white' : 'hover:bg-ink-100'}`} aria-pressed={preset === id}>
            {label}
          </button>
        ))}
        <button onClick={() => setPreset('custom')} className={`px-3 py-1.5 text-sm ${preset === 'custom' ? 'bg-[#007bff] text-white' : 'hover:bg-ink-100'}`} aria-pressed={preset === 'custom'}>Custom</button>
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-2">
          <input type="date" className="input w-auto" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="From" />
          <span>to</span>
          <input type="date" className="input w-auto" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="To" />
        </div>
      )}
    </div>
  );
}

function Stat({ color, label, value, sub }) {
  return (
    <div className={`rounded p-3 shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)] ${color}`}>
      <p className="text-[1.7rem] font-bold leading-tight tabular-nums">{value}</p>
      <p>{label}</p>
      {sub && <p className="text-sm opacity-80">{sub}</p>}
    </div>
  );
}

function Card({ title, children, tools }) {
  return (
    <div className="card mb-4">
      <div className="flex items-center justify-between gap-2 border-b border-ink-200 px-5 py-3">
        <h3 className="m-0 text-[1.1rem] font-normal">{title}</h3>
        {tools}
      </div>
      {children}
    </div>
  );
}

const Empty = () => <p className="p-6 text-center text-ink-500">No sales in this period.</p>;

// ---------- report bodies ----------

function SalesOverview({ data, price }) {
  const [view, setView] = useState('chart');
  const days = data.days.map((d) => {
    const dt = new Date(`${d.date}T00:00:00`);
    return { label: formatDate(dt.toISOString(), false), short: `${MONTHS[dt.getMonth()]} ${dt.getDate()}`, value: d.revenue };
  });
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat color="bg-success" label="Net sales" value={price(data.revenue)} sub={data.refunds ? `${price(data.refunds)} refunded in this period` : 'No refunds'} />
        <Stat color="bg-info" label="Orders" value={data.orders} sub={`${data.units} items sold`} />
        <Stat color="bg-primary" label="Average order" value={price(data.averageOrder)} sub={`${data.newCustomers} new customers`} />
        <Stat color="bg-warning" label="Discounts given" value={price(data.discounts)} sub={`Shipping collected ${price(data.shipping)}`} />
      </div>
      <Card
        title="Net sales per day"
        tools={
          <div className="flex rounded bg-ink-100 p-0.5 text-sm">
            {['chart', 'table'].map((v) => (
              <button key={v} onClick={() => setView(v)} className={`rounded px-3 py-1 capitalize ${view === v ? 'bg-white shadow-sm' : 'text-ink-500'}`} aria-pressed={view === v}>{v}</button>
            ))}
          </div>
        }
      >
        <div className="p-5">
          {view === 'chart' ? (
            <AreaChart data={days} height={300} format={price} seriesName="Net sales" />
          ) : (
            <DataTable labelHead="Date" valueHead="Net sales" rows={[...days].reverse().map((d) => ({ label: d.label, display: price(d.value) }))} />
          )}
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REPORT_PAGES.filter((p) => p.id !== 'sales').map((p) => (
          <Link key={p.id} to={`/admin/reports/${p.id}`} className="card p-4 hover:shadow-md">
            <b className="text-[#007bff]">{p.label} →</b>
          </Link>
        ))}
      </div>
    </>
  );
}

function BestSellers({ data, price }) {
  return (
    <Card title={`Top ${data.bestSellers.length} products`}>
      {data.bestSellers.length ? (
        <table className="w-full">
          <thead>
            <tr>
              <th className="admin-th">#</th>
              <th className="admin-th">Product</th>
              <th className="admin-th text-right">Units</th>
              <th className="admin-th text-right">Sales</th>
              <th className="admin-th text-right">Share</th>
            </tr>
          </thead>
          <tbody>
            {data.bestSellers.map((p, i) => {
              const total = data.bestSellers.reduce((s, x) => s + x.revenue, 0) || 1;
              return (
                <tr key={p.productId} className="border-t border-ink-200">
                  <td className="admin-td text-ink-500">{i + 1}</td>
                  <td className="admin-td">
                    <Link to={`/admin/products/${p.productId}`} className="flex items-center gap-3 hover:text-[#007bff]">
                      <Img src={p.image} alt="" className="h-10 w-10 rounded object-cover" />
                      {p.name}
                    </Link>
                  </td>
                  <td className="admin-td text-right tabular-nums">{p.units}</td>
                  <td className="admin-td text-right tabular-nums">{price(p.revenue)}</td>
                  <td className="admin-td text-right tabular-nums">{Math.round((p.revenue / total) * 100)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <Empty />
      )}
    </Card>
  );
}

function ByCategory({ data, price }) {
  const max = Math.max(...data.categories.map((x) => x.revenue), 1);
  return (
    <Card title="Sales by category">
      {data.categories.length ? (
        <div className="space-y-4 p-5">
          {data.categories.map((c) => (
            <div key={c.name}>
              <div className="flex justify-between">
                <span>{c.name}</span>
                <span><b className="tabular-nums">{price(c.revenue)}</b> <span className="text-sm text-ink-500">· {c.units} units</span></span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded bg-ink-100">
                <div className="h-full bg-primary" style={{ width: `${(c.revenue / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </Card>
  );
}

function TopCustomers({ data, price }) {
  return (
    <Card title={`Top customers (${data.topCustomers?.length || 0})`}>
      {data.topCustomers?.length ? (
        <table className="w-full">
          <thead>
            <tr>
              <th className="admin-th">#</th>
              <th className="admin-th">Customer</th>
              <th className="admin-th text-right">Orders</th>
              <th className="admin-th text-right">Spent</th>
              <th className="admin-th">Last order</th>
            </tr>
          </thead>
          <tbody>
            {data.topCustomers.map((c, i) => (
              <tr key={c.customerId || c.email} className="border-t border-ink-200">
                <td className="admin-td text-ink-500">{i + 1}</td>
                <td className="admin-td">
                  {c.customerId ? <Link to={`/admin/customers/${c.customerId}`} className="text-[#007bff] hover:underline">{c.name}</Link> : c.name}
                  <p className="text-xs text-ink-500">{c.email}</p>
                </td>
                <td className="admin-td text-right tabular-nums">{c.orders}</td>
                <td className="admin-td text-right tabular-nums">{price(c.spent)}</td>
                <td className="admin-td">{formatDate(c.last, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty />
      )}
    </Card>
  );
}

function CouponUsage({ data, price }) {
  return (
    <Card title="Coupons used" tools={<Link to="/admin/coupons" className="btn-outline btn-sm">Manage coupons</Link>}>
      {data.coupons.length ? (
        <table className="w-full">
          <thead>
            <tr>
              <th className="admin-th">Code</th>
              <th className="admin-th text-right">Orders</th>
              <th className="admin-th text-right">Discount given</th>
            </tr>
          </thead>
          <tbody>
            {data.coupons.map((c) => (
              <tr key={c.code} className="border-t border-ink-200">
                <td className="admin-td font-mono">{c.code}</td>
                <td className="admin-td text-right tabular-nums">{c.orders}</td>
                <td className="admin-td text-right tabular-nums">{price(c.discount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="p-6 text-center text-ink-500">No coupons used in this period.</p>
      )}
    </Card>
  );
}

function Exports({ range }) {
  const get = (type) => downloadFile(`/api/reports/export/${type}.csv${type === 'orders' ? qs(range) : ''}`).catch((e) => toast.error(e.message));
  const items = [
    ['orders', 'Orders', `Every order from ${formatDate(`${range.from}T00:00:00`, false)} to ${formatDate(`${range.to}T00:00:00`, false)}, one row per item, with totals, discounts, shipping and refunds. Good for accounting.`],
    ['customers', 'Customers', 'All registered customers with contact details, address, orders and total spent.'],
    ['subscribers', 'Newsletter subscribers', 'Emails from the newsletter sign-up.'],
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map(([type, label, text]) => (
        <div key={type} className="card flex flex-col p-5">
          <b className="text-[1.1rem]">{label}</b>
          <p className="mt-2 flex-1 text-sm text-ink-600">{text}</p>
          <button className="btn-primary mt-4" onClick={() => get(type)}>Download CSV</button>
        </div>
      ))}
      <p className="text-sm text-ink-500 md:col-span-3">CSV files open in Excel or Google Sheets. Products can be exported and imported in Catalog &gt; Products.</p>
    </div>
  );
}

const BODIES = { sales: SalesOverview, products: BestSellers, categories: ByCategory, customers: TopCustomers, coupons: CouponUsage };

export default function Reports() {
  const { section } = useParams();
  const { price } = useSettings();
  const r = useReportRange();
  const page = REPORT_PAGES.find((p) => p.id === section);
  const needsData = page && page.id !== 'exports';
  const { data, error, loading, reload } = useFetch(needsData ? `/api/reports/sales${qs(r.range)}` : null);
  if (!page) return <Navigate to="/admin/reports/sales" replace />;
  const Body = BODIES[page.id];

  return (
    <>
      <PageHeader title={page.title} subtitle={`${formatDate(`${r.range.from}T00:00:00`, false)} to ${formatDate(`${r.range.to}T00:00:00`, false)}`} />
      <RangeFilter {...r} />
      {page.id === 'exports' ? (
        <Exports range={r.range} />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Spinner />
      ) : (
        <div className={loading ? 'opacity-60 transition' : 'transition'}>
          <Body data={data} price={price} />
        </div>
      )}
    </>
  );
}
