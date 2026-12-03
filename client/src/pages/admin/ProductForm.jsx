import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import ImageUploader from '../../components/admin/imageUploader';
import { ErrorBox, Field, Spinner, Img } from '../../components/ui';

const BIKE_SPEC_KEYS = ['Frame', 'Fork', 'Wheel Size', 'Drivetrain', 'Brakes', 'Weight', 'Sizes'];

const EMPTY = {
  name: '',
  slug: '',
  brand: '',
  categoryId: '',
  price: '',
  compareAtPrice: '',
  sku: '',
  saleStartsAt: '',
  saleEndsAt: '',
  variants: [{ color: '', size: '', sku: '', stock: 0 }],
  shortDescription: '',
  description: '',
  specs: [],
  images: [],
  colorImages: {},
  shippingClass: 'bulky',
  featured: false,
  active: true,
};

const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const toForm = (p) => ({
  ...EMPTY,
  ...p,
  compareAtPrice: p.compareAtPrice ?? '',
  saleStartsAt: toLocal(p.saleStartsAt),
  saleEndsAt: toLocal(p.saleEndsAt),
  specs: Object.entries(p.specs || {}).map(([key, value]) => ({ key, value })),
  variants: p.variants?.length ? p.variants.map((v) => ({ ...v })) : EMPTY.variants,
  colorImages: { ...(p.colorImages || {}) },
});
const vLabel = (v) => [v.color, v.size].filter(Boolean).join(' / ') || 'Default';

/** Variant table: one row per color/size combination, each with its own SKU and stock. */
function VariantEditor({ variants, onChange, baseSku }) {
  const [colors, setColors] = useState('');
  const [sizes, setSizes] = useState('');
  const update = (i, k, v) => onChange(variants.map((x, j) => (j === i ? { ...x, [k]: k === 'stock' ? Math.max(0, parseInt(v, 10) || 0) : v } : x)));
  const generate = () => {
    const cs = colors.split(',').map((x) => x.trim()).filter(Boolean);
    const ss = sizes.split(',').map((x) => x.trim()).filter(Boolean);
    const combos = (cs.length ? cs : ['']).flatMap((c) => (ss.length ? ss : ['']).map((sz) => ({ color: c, size: sz })));
    // Keep ids and stock of combinations that already exist.
    onChange(
      combos.map((c, n) => {
        const old = variants.find((v) => (v.color || '') === c.color && (v.size || '') === c.size);
        return old || { ...c, sku: baseSku ? `${baseSku}-${String(n + 1).padStart(2, '0')}` : '', stock: 0 };
      }),
    );
  };
  const total = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded bg-ink-50 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          <span className="label">Colors</span>
          <input className="input" placeholder="Matte Black, Forest Green" value={colors} onChange={(e) => setColors(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="label">Sizes</span>
          <input className="input" placeholder="S, M, L, XL" value={sizes} onChange={(e) => setSizes(e.target.value)} />
        </label>
        <button type="button" className="btn-outline" onClick={generate} disabled={!colors.trim() && !sizes.trim()}>Generate rows</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead>
            <tr>
              <th className="admin-th">Color</th>
              <th className="admin-th">Size</th>
              <th className="admin-th">SKU</th>
              <th className="admin-th w-28">Stock</th>
              <th className="admin-th w-10" />
            </tr>
          </thead>
          <tbody>
            {variants.map((v, i) => (
              <tr key={v.id || i} className="border-t border-ink-200">
                <td className="py-1.5 pr-2"><input className="input" placeholder="None" aria-label="Color" value={v.color} onChange={(e) => update(i, 'color', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input" placeholder="None" aria-label="Size" value={v.size} onChange={(e) => update(i, 'size', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input font-mono text-sm" aria-label="SKU" value={v.sku} onChange={(e) => update(i, 'sku', e.target.value)} /></td>
                <td className="py-1.5 pr-2"><input className="input" type="number" min="0" aria-label="Stock" value={v.stock} onChange={(e) => update(i, 'stock', e.target.value)} /></td>
                <td className="py-1.5 text-right">
                  <button type="button" className="px-2 text-ink-500 hover:text-red-600 disabled:opacity-30" disabled={variants.length === 1} onClick={() => onChange(variants.filter((_, j) => j !== i))} aria-label={`Remove ${vLabel(v)}`}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm">
        <button type="button" className="btn-outline btn-sm" onClick={() => onChange([...variants, { color: '', size: '', sku: '', stock: 0 }])}>+ Add variant</button>
        <span>Total stock: <b>{total}</b></span>
      </div>
    </div>
  );
}

/** Pick which uploaded photo shows for each color. */
function ColorPhotos({ colors, images, value, onChange }) {
  if (!colors.length) return null;
  return (
    <section className="card p-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Photo for each color</h2>
        <span className="text-xs text-ink-500">Shown when a customer picks the color</span>
      </div>
      {!images.length ? (
        <p className="text-sm text-ink-500">Upload photos above first, then choose one for each color.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {colors.map((c) => (
            <div key={c}>
              <p className="mb-2 text-sm font-semibold">
                {c}
                {!value[c] && <span className="ml-2 font-normal text-ink-500">(uses the main photo)</span>}
              </p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Photo for ${c}`}>
                {images.map((url) => {
                  const on = value[c] === url;
                  return (
                    <button
                      key={url}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        const next = { ...value };
                        if (on) delete next[c];
                        else next[c] = url;
                        onChange(next);
                      }}
                      className={`relative overflow-hidden rounded border-2 ${on ? 'border-[#007bff]' : 'border-transparent opacity-70 hover:opacity-100'}`}
                    >
                      <Img src={url} alt="" className="h-16 w-20 object-cover" />
                      {on && <span className="absolute right-1 top-1 rounded-full bg-[#007bff] px-1.5 text-xs text-white">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function StockHistory({ productId }) {
  const { data } = useFetch(`/api/products/admin/${productId}/stocklog`);
  if (!data) return <Spinner className="py-6" />;
  if (!data.length) return <p className="text-sm text-ink-500">No stock changes recorded yet.</p>;
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="admin-th">When</th>
            <th className="admin-th">Variant</th>
            <th className="admin-th text-right">Change</th>
            <th className="admin-th">Reason</th>
          </tr>
        </thead>
        <tbody>
          {data.map((l) => (
            <tr key={l.id} className="border-t border-ink-200">
              <td className="px-3 py-2 text-ink-600">{formatDate(l.at)}</td>
              <td className="px-3 py-2">{l.variantLabel || 'Default'}</td>
              <td className={`px-3 py-2 text-right font-semibold tabular-nums ${l.delta < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {l.delta > 0 ? '+' : ''}{l.delta} <span className="font-normal text-ink-500">({l.before} → {l.after})</span>
              </td>
              <td className="px-3 py-2 text-ink-600">{l.reason}{l.orderNumber ? ` · ${l.orderNumber}` : ''}{l.by && l.by !== 'system' ? ` · ${l.by}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { data: categories } = useFetch('/api/categories');
  const { data: product, error: loadError } = useFetch(isNew ? null : `/api/products/admin/${id}`);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (product) setForm(toForm(product));
  }, [product]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const bind = (k) => ({ value: form[k], onChange: (e) => set(k, e.target.value) });
  const category = categories?.find((c) => c.id === form.categoryId);

  const setSpec = (i, k, v) => set('specs', form.specs.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      ...form,
      specs: Object.fromEntries(form.specs.filter((s) => s.key.trim() && s.value.trim()).map((s) => [s.key.trim(), s.value.trim()])),
      compareAtPrice: form.compareAtPrice === '' ? null : form.compareAtPrice,
      saleStartsAt: form.compareAtPrice && form.saleStartsAt ? new Date(form.saleStartsAt).toISOString() : null,
      saleEndsAt: form.compareAtPrice && form.saleEndsAt ? new Date(form.saleEndsAt).toISOString() : null,
    };
    try {
      if (isNew) await api.post('/api/products', body);
      else await api.put(`/api/products/${id}`, body);
      setDirty(false);
      toast.success(isNew ? 'Product created' : 'Product saved');
      navigate('/admin/products');
    } catch (err) {
      setError(err);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (loadError) return <ErrorBox error={loadError} />;
  if (!isNew && !product) return <Spinner />;

  return (
    <form onSubmit={save}>
      <PageHeader
        title={isNew ? 'Add product' : form.name || 'Edit product'}
        subtitle={!isNew && product?.slug ? `/product/${product.slug}` : 'Fill in the details and upload photos'}
        actions={
          <>
            <Link to="/admin/products" className="btn-outline">Cancel</Link>
            {!isNew && product?.active && (
              <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer" className="btn-outline">View in store ↗</a>
            )}
            <button className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save product'}</button>
          </>
        }
      />
      <ErrorBox error={error} />

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Basic info</h2>
            <Field label="Product name">
              <input className="input" required {...bind('name')} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Brand">
                <input className="input" {...bind('brand')} />
              </Field>
              <Field label="SKU">
                <input className="input" {...bind('sku')} />
              </Field>
            </div>
            <Field label="Short description" hint="Shown under the product name">
              <input className="input" maxLength={300} {...bind('shortDescription')} />
            </Field>
            <Field label="Full description" hint="Leave an empty line between paragraphs">
              <textarea className="input min-h-40" {...bind('description')} />
            </Field>
          </section>

          <section className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Photos</h2>
              {category && <span className="text-xs text-ink-400">Folder: /uploads/{category.slug}/</span>}
            </div>
            <ImageUploader folder={category?.slug} value={form.images} onChange={(v) => set('images', v)} disabledText="Choose a category first. Photos are saved in that category's folder." />
            <p className="mt-2 text-xs text-ink-400">The first photo is the main image. Hover a photo to reorder or remove it.</p>
          </section>

          <ColorPhotos colors={[...new Set(form.variants.map((v) => v.color.trim()).filter(Boolean))]} images={form.images} value={form.colorImages || {}} onChange={(v) => set('colorImages', v)} />

          <section className="card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Variants and stock</h2>
              <span className="text-xs text-ink-500">Each color and size combination has its own stock</span>
            </div>
            {product?.variantsReview && (
              <p className="mb-3 rounded border-l-4 border-[#ffc107] bg-[#fff3cd] px-3 py-2 text-sm text-[#856404]">
                The old single stock number was split evenly between the colors. Check the numbers below and save.
              </p>
            )}
            <VariantEditor variants={form.variants} onChange={(v) => set('variants', v)} baseSku={form.sku} />
          </section>

          <section className="card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Specifications</h2>
              <div className="flex gap-2">
                {form.specs.length === 0 && (
                  <button type="button" className="btn-outline btn-sm" onClick={() => set('specs', BIKE_SPEC_KEYS.map((key) => ({ key, value: '' })))}>
                    Use bike template
                  </button>
                )}
                <button type="button" className="btn-outline btn-sm" onClick={() => set('specs', [...form.specs, { key: '', value: '' }])}>
                  + Add row
                </button>
              </div>
            </div>
            {form.specs.length === 0 ? (
              <p className="text-sm text-ink-500">No specs yet.</p>
            ) : (
              <div className="space-y-2">
                {form.specs.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input w-40 shrink-0 sm:w-48" placeholder="e.g. Frame" value={s.key} onChange={(e) => setSpec(i, 'key', e.target.value)} />
                    <input className="input" placeholder="e.g. 6061 Aluminum" value={s.value} onChange={(e) => setSpec(i, 'value', e.target.value)} />
                    <button type="button" className="btn-ghost px-3 text-ink-400 hover:text-red-600" onClick={() => set('specs', form.specs.filter((_, j) => j !== i))} aria-label="Remove row">
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
          {!isNew && (
            <section className="card p-6">
              <h2 className="mb-4 font-bold">Stock history</h2>
              <StockHistory productId={id} />
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Status</h2>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
              Visible in store
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} />
              Featured on home page
            </label>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Category</h2>
            <select className="input" required value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              <option value="">Choose a category</option>
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {!isNew && product && product.categoryId !== form.categoryId && form.categoryId && (
              <p className="text-xs text-amber-700">Photos will be moved to /uploads/{category?.slug}/ when you save.</p>
            )}
            <Link to="/admin/categories" className="text-xs font-semibold text-brand-600">Manage categories</Link>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Pricing and stock</h2>
            <Field label="Price (₱)">
              <input className="input" type="number" min="0" step="0.01" required {...bind('price')} />
            </Field>
            <Field label="Compare-at price (₱)" hint="Regular price, shown crossed out while on sale">
              <input className="input" type="number" min="0" step="0.01" {...bind('compareAtPrice')} />
            </Field>
            {Number(form.compareAtPrice) > Number(form.price) && (
              <div className="space-y-3 rounded bg-ink-50 p-3">
                <p className="text-sm font-semibold">Sale schedule (optional)</p>
                <Field label="Sale starts"><input className="input" type="datetime-local" {...bind('saleStartsAt')} /></Field>
                <Field label="Sale ends"><input className="input" type="datetime-local" {...bind('saleEndsAt')} /></Field>
                <p className="text-xs text-ink-500">Outside these dates the product sells at the compare-at price. Leave empty to keep the sale on.</p>
              </div>
            )}
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Shipping size</h2>
            <select className="input" value={form.shippingClass || 'bulky'} onChange={(e) => set('shippingClass', e.target.value)} aria-label="Shipping size">
              <option value="small">Small (helmet, lights, lock)</option>
              <option value="medium">Medium (kids bike, frame, wheels)</option>
              <option value="bulky">Bulky (full-size bike, e-bike)</option>
            </select>
            <p className="text-xs text-ink-500">Rates per size are set in <Link to="/admin/shipping" className="text-[#007bff]">Shipping rates</Link>.</p>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Search and URL</h2>
            <Field label="URL slug" hint="Leave empty to generate from the name">
              <input className="input" {...bind('slug')} />
            </Field>
          </section>
        </div>
      </div>
    </form>
  );
}
