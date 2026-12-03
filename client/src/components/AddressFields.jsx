// Province → City/Municipality → Barangay dropdowns (PSGC data via /api/locations).
// Each list only loads after the one before it is chosen. Falls back to plain
// text inputs if the address list cannot be loaded.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Field } from './ui';

const norm = (s = '') => s.toLowerCase().replace(/^city of /, '').replace(/ city$/, '').replace(/[^a-z0-9ñ]/g, '');

function useList(url) {
  const [state, setState] = useState({ data: null, error: null, loading: false });
  useEffect(() => {
    if (!url) {
      setState({ data: null, error: null, loading: false });
      return undefined;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get(url)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }));
    return () => {
      alive = false;
    };
  }, [url]);
  return state;
}

/**
 * value: address object { province, provinceCode, city, cityCode, barangay, barangayCode, zip, islandGroup }
 * onChange(nextAddress)
 */
export default function AddressFields({ value, onChange, required = false, className = '' }) {
  const a = value || {};
  const provinces = useList('/api/locations/provinces');
  const cities = useList(a.provinceCode ? `/api/locations/cities?province=${a.provinceCode}` : null);
  const barangays = useList(a.cityCode ? `/api/locations/barangays?city=${a.cityCode}` : null);
  const set = (patch) => onChange({ ...a, ...patch });

  // Saved addresses from before the dropdowns only have names: match them to codes once.
  useEffect(() => {
    if (provinces.data && a.province && !a.provinceCode) {
      const p = provinces.data.find((x) => norm(x.name) === norm(a.province) || (norm(a.province) === 'ncr' && x.name === 'Metro Manila'));
      if (p) set({ provinceCode: p.code, province: p.name, islandGroup: p.islandGroup });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinces.data, a.province, a.provinceCode]);
  useEffect(() => {
    if (cities.data && a.city && !a.cityCode) {
      const c = cities.data.find((x) => norm(x.name) === norm(a.city));
      if (c) set({ cityCode: c.code, city: c.name });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cities.data, a.city, a.cityCode]);
  useEffect(() => {
    if (barangays.data && a.barangay && !a.barangayCode) {
      const b = barangays.data.find((x) => norm(x.name) === norm(a.barangay));
      if (b) set({ barangayCode: b.code, barangay: b.name });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barangays.data, a.barangay, a.barangayCode]);

  // API unavailable: plain text inputs so checkout never gets stuck.
  if (provinces.error) {
    return (
      <>
        <Field label="Province" className={className}><input className="input" required={required} value={a.province || ''} onChange={(e) => set({ province: e.target.value, provinceCode: '' })} /></Field>
        <Field label="City / Municipality" className={className}><input className="input" required={required} value={a.city || ''} onChange={(e) => set({ city: e.target.value, cityCode: '' })} /></Field>
        <Field label="Barangay" className={className}><input className="input" value={a.barangay || ''} onChange={(e) => set({ barangay: e.target.value, barangayCode: '' })} /></Field>
        <Field label="ZIP code" className={className}><input className="input" inputMode="numeric" value={a.zip || ''} onChange={(e) => set({ zip: e.target.value })} /></Field>
      </>
    );
  }

  const pick = (list, code) => list?.find((x) => x.code === code);
  return (
    <>
      <Field label="Province" className={className}>
        <select
          className="input"
          required={required}
          autoComplete="address-level1"
          value={a.provinceCode || ''}
          onChange={(e) => {
            const p = pick(provinces.data, e.target.value);
            set({ provinceCode: p?.code || '', province: p?.name || '', islandGroup: p?.islandGroup || '', cityCode: '', city: '', barangayCode: '', barangay: '' });
          }}
        >
          <option value="">{provinces.loading || !provinces.data ? 'Loading provinces...' : 'Choose province'}</option>
          {(provinces.data || []).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
      </Field>
      <Field label="City / Municipality" className={className}>
        <select
          className="input"
          required={required}
          autoComplete="address-level2"
          disabled={!a.provinceCode}
          value={a.cityCode || ''}
          onChange={(e) => {
            const c = pick(cities.data, e.target.value);
            set({ cityCode: c?.code || '', city: c?.name || '', barangayCode: '', barangay: '' });
          }}
        >
          <option value="">{!a.provinceCode ? 'Choose province first' : cities.loading ? 'Loading...' : 'Choose city or municipality'}</option>
          {(cities.data || []).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Barangay" className={className}>
        <select
          className="input"
          required={required}
          disabled={!a.cityCode}
          value={a.barangayCode || ''}
          onChange={(e) => {
            const b = pick(barangays.data, e.target.value);
            set({ barangayCode: b?.code || '', barangay: b?.name || '' });
          }}
        >
          <option value="">{!a.cityCode ? 'Choose city first' : barangays.loading ? 'Loading...' : 'Choose barangay'}</option>
          {(barangays.data || []).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
        </select>
      </Field>
      <Field label="ZIP code" className={className}>
        <input className="input" inputMode="numeric" autoComplete="postal-code" maxLength={4} value={a.zip || ''} onChange={(e) => set({ zip: e.target.value.replace(/[^\d]/g, '') })} />
      </Field>
    </>
  );
}
