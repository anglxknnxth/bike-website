// Shipping rates editor: zones (by province or city), rates per item size,
// free-shipping rule, store pickup, and a live calculator to test any address.
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import AddressFields from '../../components/AddressFields';
import { ErrorBox, Field, Spinner } from '../../components/ui';

const CLASSES = [
  ['small', 'Small', 'Helmets, lights, locks, bottles'],
  ['medium', 'Medium', 'Kids bikes, frames, wheels'],
  ['bulky', 'Bulky', 'Full-size bikes, e-bikes'],
];
const GROUPS = [['luzon', 'Luzon'], ['visayas', 'Visayas'], ['mindanao', 'Mindanao']];

function Card({ title, tools, children }) {
  return (
    <div className="card mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 px-5 py-3">
        <h3 className="m-0 text-[1.1rem] font-normal">{title}</h3>
        {tools}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function RateInputs({ rates, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {CLASSES.map(([k, label]) => (
        <label key={k} className="text-sm">
          <span className="mb-1 block font-semibold">{label} (₱)</span>
          <input className="input" type="number" min="0" value={rates[k] ?? 0} onChange={(e) => onChange({ ...rates, [k]: Number(e.target.value) })} />
        </label>
      ))}
    </div>
  );
}

function Chip({ children, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-ink-100 px-2 py-1 text-sm">
      {children}
      <button type="button" onClick={onRemove} className="text-ink-500 hover:text-red-600" aria-label={`Remove ${children}`}>✕</button>
    </span>
  );
}

/** Province dropdown, then city dropdown, to add coverage to a zone. */
function CoveragePicker({ provinces, zone, onChange }) {
  const [prov, setProv] = useState('');
  const { data: cities } = useFetch(prov ? `/api/locations/cities?province=${prov}` : null);
  const provName = (c) => provinces.find((p) => p.code === c)?.name || c;
  const addProvince = () => {
    if (prov && !zone.provinces.includes(prov)) onChange({ ...zone, provinces: [...zone.provinces, prov] });
  };
  const addCity = (code) => {
    const c = cities?.find((x) => x.code === code);
    if (!c || zone.cities.includes(code)) return;
    const label = prov === '130000000' ? c.name : `${c.name}, ${provName(prov)}`;
    onChange({ ...zone, cities: [...zone.cities, code], cityLabels: { ...(zone.cityLabels || {}), [code]: label } });
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {zone.provinces.map((c) => (
          <Chip key={c} onRemove={() => onChange({ ...zone, provinces: zone.provinces.filter((x) => x !== c) })}>Whole {provName(c)}</Chip>
        ))}
        {zone.cities.map((c) => (
          <Chip key={c} onRemove={() => onChange({ ...zone, cities: zone.cities.filter((x) => x !== c) })}>{zone.cityLabels?.[c] || c}</Chip>
        ))}
        {!zone.provinces.length && !zone.cities.length && <span className="text-sm text-[#dc3545]">No places yet. Add a province or city below.</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-auto" value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Province">
          <option value="">Choose province</option>
          {provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <button type="button" className="btn-outline btn-sm" disabled={!prov || zone.provinces.includes(prov)} onClick={addProvince}>+ Whole province</button>
        <select className="input w-auto" value="" disabled={!prov || !cities} onChange={(e) => addCity(e.target.value)} aria-label="Add a city">
          <option value="">{prov ? '+ Add one city' : 'Pick a province first'}</option>
          {(cities || []).map((c) => <option key={c.code} value={c.code} disabled={zone.cities.includes(c.code)}>{c.name}</option>)}
        </select>
      </div>
    </div>
  );
}

function Calculator({ config, price }) {
  const [address, setAddress] = useState({});
  const [counts, setCounts] = useState({ small: 0, medium: 0, bulky: 1 });
  const [subtotal, setSubtotal] = useState(25000);
  const [method, setMethod] = useState('delivery');
  const [result, setResult] = useState(null);
  const key = JSON.stringify([config, address.provinceCode, address.cityCode, address.islandGroup, counts, subtotal, method]);
  useEffect(() => {
    const t = setTimeout(() => {
      api.post('/api/shipping/test', { config, address, counts, subtotal, method }).then(setResult).catch(() => setResult(null));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <Card title="Rate calculator" tools={<span className="text-sm text-ink-500">Updates as you change the address, items or the rates above (before saving)</span>}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <AddressFields value={address} onChange={setAddress} />
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {CLASSES.map(([k, label]) => (
              <label key={k} className="text-sm">
                <span className="mb-1 block font-semibold">{label} items</span>
                <input className="input" type="number" min="0" value={counts[k]} onChange={(e) => setCounts({ ...counts, [k]: Math.max(0, Number(e.target.value)) })} />
              </label>
            ))}
          </div>
          <Field label="Order subtotal (₱)"><input className="input" type="number" min="0" value={subtotal} onChange={(e) => setSubtotal(Number(e.target.value))} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={method === 'pickup'} onChange={(e) => setMethod(e.target.checked ? 'pickup' : 'delivery')} /> Store pickup</label>
          {result && (
            <div className="rounded bg-ink-50 p-4">
              <p className="text-sm text-ink-600">{result.zone.name}{result.zone.days ? ` · ${result.zone.days}` : ''}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{result.fee === 0 ? 'Free' : price(result.fee)}</p>
              {result.subsidy > 0 && (
                <p className="text-sm text-emerald-700">Rate {price(result.original)}, shop covers {price(result.subsidy)}</p>
              )}
              {result.topClass && <p className="text-xs text-ink-500">Based on the biggest item: {result.topClass}</p>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function Shipping() {
  const { price, reload: reloadSettings } = useSettings();
  const { data: saved, error, reload } = useFetch('/api/shipping/config');
  const { data: provinces } = useFetch('/api/locations/provinces');
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (saved) setConfig(structuredClone(saved));
  }, [saved]);
  const dirty = useMemo(() => config && saved && JSON.stringify(config) !== JSON.stringify(saved), [config, saved]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!config || !provinces) return <Spinner />;

  const set = (patch) => setConfig({ ...config, ...patch });
  const setZone = (i, z) => set({ zones: config.zones.map((x, j) => (j === i ? z : x)) });
  const save = async () => {
    setBusy(true);
    try {
      const next = await api.put('/api/shipping/config', config);
      setConfig(next);
      reload();
      reloadSettings();
      toast.success('Shipping rates saved. Checkout uses them right away.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Shipping rates"
        subtitle={`Shipping from ${config.origin}`}
        actions={
          <>
            {dirty && <button className="btn-outline btn-sm" onClick={() => setConfig(structuredClone(saved))}>Discard</button>}
            <button className="btn-primary btn-sm" onClick={save} disabled={busy || !dirty}>{busy ? 'Saving...' : dirty ? 'Save rates' : 'Saved'}</button>
          </>
        }
      />
      <div className="mb-4 rounded border-l-4 border-[#17a2b8] bg-[var(--admin-surface)] p-4 text-sm shadow-sm">
        <b>How the fee is computed.</b> The customer's city or province picks the zone. The fee is the zone rate for the <b>biggest item</b> in the cart
        (small, medium or bulky), plus <b>{config.extraPercent}%</b> for every additional medium or bulky item. Small items ride along for free when there
        is a bigger item. Places not in any zone use the Luzon, Visayas or Mindanao rate. The starting numbers are estimates: replace them with your real courier quotes.
      </div>

      <Card title="Item sizes">
        <div className="grid gap-3 sm:grid-cols-3">
          {CLASSES.map(([k, label, text]) => (
            <div key={k} className="rounded bg-ink-50 p-3 text-sm"><b>{label}</b><p className="text-ink-600">{text}</p></div>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-500">Set each product's size in Products &gt; Edit &gt; Shipping size.</p>
      </Card>

      <Card
        title="Delivery zones"
        tools={<button className="btn-outline btn-sm" onClick={() => set({ zones: [...config.zones, { id: `zone-${Date.now()}`, name: 'New zone', days: '', provinces: [], cities: [], cityLabels: {}, rates: { small: 0, medium: 0, bulky: 0 } }] })}>+ Add zone</button>}
      >
        <p className="mb-4 text-sm text-ink-500">A city listed in a zone wins over a whole province, so you can give your nearby cities a cheaper rate.</p>
        <div className="space-y-4">
          {config.zones.map((z, i) => (
            <div key={z.id} className="rounded border border-ink-200 p-4">
              <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                <Field label="Zone name"><input className="input" value={z.name} onChange={(e) => setZone(i, { ...z, name: e.target.value })} /></Field>
                <Field label="Delivery time"><input className="input" placeholder="1 to 2 days" value={z.days} onChange={(e) => setZone(i, { ...z, days: e.target.value })} /></Field>
                <div className="flex gap-1">
                  <button className="btn-outline btn-sm" disabled={i === 0} onClick={() => { const zs = [...config.zones]; [zs[i - 1], zs[i]] = [zs[i], zs[i - 1]]; set({ zones: zs }); }} aria-label="Move up">↑</button>
                  <button className="btn-danger btn-sm" onClick={() => confirm(`Remove zone "${z.name}"?`) && set({ zones: config.zones.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              </div>
              <RateInputs rates={z.rates} onChange={(rates) => setZone(i, { ...z, rates })} />
              <div className="mt-3"><CoveragePicker provinces={provinces} zone={z} onChange={(nz) => setZone(i, nz)} /></div>
              <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(z.noFreeShipping)} onChange={(e) => setZone(i, { ...z, noFreeShipping: e.target.checked })} /> No free-shipping discount for this zone</label>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Everywhere else">
        <div className="space-y-4">
          {GROUPS.map(([g, label]) => {
            const x = config.islandGroups[g];
            return (
              <div key={g} className="grid gap-3 rounded border border-ink-200 p-4 lg:grid-cols-[220px_160px_1fr] lg:items-end">
                <Field label={`${label} name`}><input className="input" value={x.name} onChange={(e) => set({ islandGroups: { ...config.islandGroups, [g]: { ...x, name: e.target.value } } })} /></Field>
                <Field label="Delivery time"><input className="input" value={x.days} onChange={(e) => set({ islandGroups: { ...config.islandGroups, [g]: { ...x, days: e.target.value } } })} /></Field>
                <RateInputs rates={x.rates} onChange={(rates) => set({ islandGroups: { ...config.islandGroups, [g]: { ...x, rates } } })} />
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-x-4 lg:grid-cols-2">
        <Card title="Rules">
          <div className="space-y-4">
            <Field label="Ships from"><input className="input" value={config.origin} onChange={(e) => set({ origin: e.target.value })} /></Field>
            <Field label="Each additional medium or bulky item adds (%)" hint="50 means a second bike costs half the bike rate">
              <input className="input" type="number" min="0" max="200" value={config.extraPercent} onChange={(e) => set({ extraPercent: Number(e.target.value) })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Free shipping from (₱)" hint="0 turns it off">
                <input className="input" type="number" min="0" value={config.freeShipping.threshold} onChange={(e) => set({ freeShipping: { ...config.freeShipping, threshold: Number(e.target.value) } })} />
              </Field>
              <Field label="Shop covers up to (₱)" hint="0 means the whole fee is free">
                <input className="input" type="number" min="0" value={config.freeShipping.maxSubsidy} onChange={(e) => set({ freeShipping: { ...config.freeShipping, maxSubsidy: Number(e.target.value) } })} />
              </Field>
            </div>
            <p className="text-sm text-ink-500">
              {config.freeShipping.threshold > 0
                ? config.freeShipping.maxSubsidy > 0
                  ? `Orders of ${price(config.freeShipping.threshold)} or more get up to ${price(config.freeShipping.maxSubsidy)} off shipping. The customer pays the rest.`
                  : `Orders of ${price(config.freeShipping.threshold)} or more ship free, whatever the distance.`
                : 'No free shipping.'}
            </p>
          </div>
        </Card>
        <Card title="Store pickup">
          <div className="space-y-4">
            <label className="flex items-center gap-2"><input type="checkbox" checked={config.pickup.enabled} onChange={(e) => set({ pickup: { ...config.pickup, enabled: e.target.checked } })} /> Offer free store pickup at checkout</label>
            <Field label="Label"><input className="input" value={config.pickup.label} onChange={(e) => set({ pickup: { ...config.pickup, label: e.target.value } })} /></Field>
            <Field label="Instructions for the customer"><textarea className="input min-h-20" value={config.pickup.instructions} onChange={(e) => set({ pickup: { ...config.pickup, instructions: e.target.value } })} /></Field>
          </div>
        </Card>
      </div>

      <Calculator config={config} price={price} />
    </>
  );
}
