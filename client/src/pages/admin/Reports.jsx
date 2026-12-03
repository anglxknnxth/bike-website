import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { downloadFile, formatDate, qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { AreaChart, DataTable } from '../../components/admin/Charts';
import { ErrorBox, Img, Spinner } from '../../components/ui';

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

export default function Reports() {
  const { price } = useSettings();
  const [preset, setPreset] = useState('30d');
  const [custom, setCustom] = useState(() => ({ from: ymd(daysAgo(29)), to: ymd(new Date()) }));
  const [view, setView] = useState('chart');
  const range = useMemo(() => {
    if (preset === 'custom') return custom;
    const [f, t] = PRESETS.find((p) => p[0] === preset)[2]();
    return { from: ymd(f), to: ymd(t) };
  }, [preset, custom]);
  const { data, error, loading, reload } = useFetch(`/api/reports/sales${qs(range)}`);

  const exportCsv = (type) => downloadFile(`/api/reports/export/${type}.csv${type === 'orders' ? qs(range) : ''}`).catch((e) => toast.error(e.message));
  const days = (data?.days || []).map((d) => {
    const dt = new Date(`${d.date}T00:00:00`);
    return { label: formatDate(dt.toISOString(), false), short: `${MONTHS[dt.getMonth()]} ${dt.getDate()}`, value: d.revenue };
  });

  return (
    <>
      <PageHeader title="Reports" />
      {/* Filters: one row above everything they scope */}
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
        <div className="ml-auto flex gap-2">
          <button className="btn-outline btn-sm" onClick={() => exportCsv('orders')}>Export orders CSV</button>
          <button className="btn-outline btn-sm" onClick={() => exportCsv('customers')}>Customers CSV</button>
        </div>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Spinner />
      ) : (
        <div className={loading ? 'opacity-60 transition' : 'transition'}>
          <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat color="bg-success" label="Net sales" value={price(data.revenue)} sub={data.refunds ? `${price(data.refunds)} refunded in this period` : 'No refunds'} />
            <Stat color="bg-info" label="Orders" value={data.orders} sub={`${data.units} items sold`} />
            <Stat color="bg-primary" label="Average order" value={price(data.averageOrder)} sub={`${data.newCustomers} new customers`} />
            <Stat color="bg-warning" label="Discounts given" value={price(data.discounts)} sub={`Shipping collected ${price(data.shipping)}`} />
          </div>

          <Card
            title={`Net sales per day · ${formatDate(`${data.from}T00:00:00`, false)} to ${formatDate(`${data.to}T00:00:00`, false)}`}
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
                <AreaChart data={days} height={280} format={price} seriesName="Net sales" />
              ) : (
                <DataTable labelHead="Date" valueHead="Net sales" rows={[...days].reverse().map((d) => ({ label: d.label, display: price(d.value) }))} />
              )}
            </div>
          </Card>

          <div className="grid gap-x-4 xl:grid-cols-2">
            <Card title="Best-selling products">
              {data.bestSellers.length ? (
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="admin-th">#</th>
                      <th className="admin-th">Product</th>
                      <th className="admin-th text-right">Units</th>
                      <th className="admin-th text-right">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bestSellers.map((p, i) => (
                      <tr key={p.productId} className="border-t border-ink-200">
                        <td className="admin-td text-ink-500">{i + 1}</td>
                        <td className="admin-td">
                          <span className="flex items-center gap-3">
                            <Img src={p.image} alt="" className="h-10 w-10 rounded object-cover" />
                            {p.name}
                          </span>
                        </td>
                        <td className="admin-td text-right tabular-nums">{p.units}</td>
                        <td className="admin-td text-right tabular-nums">{price(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="p-6 text-center text-ink-500">No sales in this period.</p>
              )}
            </Card>
            <div>
              <Card title="Sales by category">
                {data.categories.length ? (
                  <div className="space-y-3 p-5">
                    {data.categories.map((c) => (
                      <div key={c.name}>
                        <div className="flex justify-between">
                          <span>{c.name}</span>
                          <span><b className="tabular-nums">{price(c.revenue)}</b> <span className="text-sm text-ink-500">· {c.units} units</span></span>
                        </div>
                        <div className="mt-1 h-2.5 overflow-hidden rounded bg-ink-100">
                          <div className="h-full bg-primary" style={{ width: `${(c.revenue / Math.max(...data.categories.map((x) => x.revenue), 1)) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="p-6 text-center text-ink-500">No sales in this period.</p>
                )}
              </Card>
              <Card title="Coupons used">
                {data.coupons.length ? (
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="admin-th">Code</th>
                        <th className="admin-th text-right">Orders</th>
                        <th className="admin-th text-right">Discount</th>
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
            </div>
          </div>
        </div>
      )}
    </>
  );
}
