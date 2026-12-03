import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, downloadFile, qs } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import { EmptyState, ErrorBox, Img, Modal, Spinner } from '../../components/ui';

const ACTION_BADGE = { update: 'bg-primary', same: 'bg-secondary', skip: 'bg-danger' };

function ImportModal({ open, onClose, onDone }) {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const reset = () => {
    setCsv('');
    setFileName('');
    setPreview(null);
  };
  const run = async (dryRun) => {
    setBusy(true);
    try {
      const res = await api.post('/api/products/admin/import', { csv, dryRun });
      if (dryRun) setPreview(res.rows);
      else {
        toast.success(`Imported: ${res.rows.filter((r) => r.action === 'update').length} row(s) changed`);
        onDone();
        reset();
        onClose();
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const changes = preview?.filter((r) => r.action === 'update').length || 0;
  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title="Import products from CSV" wide>
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-ink-600">
        <li>Click <b>Export CSV</b> to get the current list (one row per variant).</li>
        <li>Edit prices, stock, active/featured in Excel or Google Sheets. Add rows for new variants or products.</li>
        <li>Save as CSV and upload it here. You will see every change before it is applied.</li>
      </ol>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setFileName(f.name);
          setCsv(await f.text());
          setPreview(null);
          e.target.value = '';
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-outline" onClick={() => fileRef.current?.click()}>Choose CSV file</button>
        {fileName && <span className="text-sm">{fileName}</span>}
        <button className="btn-primary ml-auto" disabled={!csv || busy} onClick={() => run(true)}>Preview changes</button>
      </div>
      {preview && (
        <div className="mt-4">
          <p className="mb-2 text-sm"><b>{changes}</b> row(s) will change, {preview.filter((r) => r.action === 'skip').length} skipped, {preview.filter((r) => r.action === 'same').length} unchanged.</p>
          <div className="max-h-80 overflow-y-auto rounded border border-ink-200">
            <table className="w-full text-sm">
              <thead><tr><th className="admin-th">Line</th><th className="admin-th">Product</th><th className="admin-th">Change</th></tr></thead>
              <tbody>
                {preview.map((r) => (
                  <tr key={r.line} className="border-t border-ink-200">
                    <td className="admin-td text-ink-500">{r.line}</td>
                    <td className="admin-td">{r.label}</td>
                    <td className="admin-td"><span className={`badge mr-2 ${ACTION_BADGE[r.action]}`}>{r.action}</span>{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex justify-end">
            <button className="btn-primary" disabled={!changes || busy} onClick={() => run(false)}>{busy ? 'Importing...' : `Apply ${changes} change(s)`}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Products() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [importOpen, setImportOpen] = useState(false);
  const { data: categories } = useFetch('/api/categories');
  const { data: products, loading, error, reload, setData } = useFetch(`/api/products/admin/all${qs({ q, category, sort: stockFilter ? 'stock' : 'name', lowStock: stockFilter })}`);
  const { price } = useSettings();

  const toggle = async (p, field) => {
    const next = { ...p, [field]: !p[field] };
    setData(products.map((x) => (x.id === p.id ? next : x)));
    try {
      await api.put(`/api/products/${p.id}`, next);
    } catch (err) {
      toast.error(err.message);
      reload();
    }
  };

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"? Its images will also be deleted. This cannot be undone.`)) return;
    try {
      await api.del(`/api/products/${p.id}`);
      toast.success('Product deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const bulk = async (action) => {
    const ids = [...selected];
    let percent;
    if (action === 'price') {
      const v = prompt('Change prices by what percent? Use a negative number to lower them (e.g. -10 for 10% off).');
      if (v === null) return;
      percent = Number(v);
      if (!percent) return toast.error('Enter a number like 10 or -10');
    }
    if (action === 'delete' && !confirm(`Delete ${ids.length} product(s) and their images? This cannot be undone.`)) return;
    try {
      const r = await api.post('/api/products/admin/bulk', { ids, action, percent });
      toast.success(`${r.count} product(s) updated`);
      setSelected(new Set());
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const all = products || [];
  const allChecked = all.length > 0 && all.every((p) => selected.has(p.id));
  const flip = (id) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={products ? `${products.length} products` : ''}
        actions={
          <>
            <Link to="/admin/products/new" className="btn-primary btn-sm">+ Add product</Link>
            <button className="btn-outline btn-sm" onClick={() => downloadFile('/api/products/admin/export.csv').catch((e) => toast.error(e.message))}>Export CSV</button>
            <button className="btn-outline btn-sm" onClick={() => setImportOpen(true)}>Import CSV</button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search name, brand, SKU" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {(categories || []).map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select className="input w-auto" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} aria-label="Stock">
          <option value="">Any stock</option>
          <option value="1">Low stock (3 or less)</option>
        </select>
      </div>

      {selected.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded bg-[#007bff] px-4 py-2 text-white">
          <b>{selected.size} selected</b>
          <span className="mx-2 opacity-60">|</span>
          {[
            ['show', 'Show'],
            ['hide', 'Hide'],
            ['feature', 'Feature'],
            ['unfeature', 'Unfeature'],
            ['price', 'Change price %'],
          ].map(([a, l]) => (
            <button key={a} className="rounded bg-white/15 px-3 py-1 text-sm hover:bg-white/25" onClick={() => bulk(a)}>{l}</button>
          ))}
          <button className="rounded bg-[#dc3545] px-3 py-1 text-sm hover:bg-[#c82333]" onClick={() => bulk('delete')}>Delete</button>
          <button className="ml-auto text-sm underline" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !products ? (
        <Spinner />
      ) : products.length === 0 ? (
        <EmptyState title="No products" text={q || category || stockFilter ? 'Nothing matches your filters.' : 'Add your first bike.'} action={<Link to="/admin/products/new" className="btn-primary">Add product</Link>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead>
              <tr>
                <th className="admin-th w-10">
                  <input type="checkbox" checked={allChecked} onChange={() => setSelected(allChecked ? new Set() : new Set(all.map((p) => p.id)))} aria-label="Select all" />
                </th>
                <th className="admin-th">Product</th>
                <th className="admin-th">Category</th>
                <th className="admin-th text-right">Price</th>
                <th className="admin-th text-right">Stock</th>
                <th className="admin-th text-center">Featured</th>
                <th className="admin-th text-center">Visible</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody className={loading ? 'opacity-60' : ''}>
              {products.map((p) => (
                <tr key={p.id} className={`border-t border-ink-200 hover:bg-ink-50 ${selected.has(p.id) ? 'bg-brand-50' : ''}`}>
                  <td className="admin-td">
                    <input type="checkbox" checked={selected.has(p.id)} onChange={() => flip(p.id)} aria-label={`Select ${p.name}`} />
                  </td>
                  <td className="admin-td">
                    <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <Img src={p.images?.[0]} alt="" className="h-12 w-16 shrink-0 rounded object-cover" />
                      <span>
                        <span className="block font-semibold text-[#007bff] hover:underline">{p.name}</span>
                        <span className="block text-xs text-ink-500">
                          {(p.variants || []).length > 1 ? `${p.variants.length} variants` : p.sku || p.slug}
                          {p.variantsReview && <span className="badge bg-warning ml-2">Check variant stock</span>}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="admin-td text-ink-600">{p.category?.name || <span className="text-red-600">None</span>}</td>
                  <td className="admin-td text-right">
                    {price(p.price)}
                    {p.compareAtPrice > p.price && <span className="block text-xs text-ink-500 line-through">{price(p.compareAtPrice)}</span>}
                  </td>
                  <td className="admin-td text-right">
                    <span className={`badge ${p.stock === 0 ? 'bg-danger' : p.stock <= 3 ? 'bg-warning' : 'bg-success'}`}>{p.stock}</span>
                  </td>
                  <td className="admin-td text-center">
                    <input type="checkbox" checked={p.featured} onChange={() => toggle(p, 'featured')} aria-label="Featured" />
                  </td>
                  <td className="admin-td text-center">
                    <input type="checkbox" checked={p.active} onChange={() => toggle(p, 'active')} aria-label="Visible in store" />
                  </td>
                  <td className="admin-td whitespace-nowrap text-right">
                    <Link to={`/admin/products/${p.id}`} className="btn-outline btn-sm mr-1">Edit</Link>
                    <button onClick={() => remove(p)} className="btn-danger btn-sm">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={reload} />
    </>
  );
}
