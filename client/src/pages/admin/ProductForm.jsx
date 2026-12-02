import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import ImageUploader from '../../components/admin/ImageUploader';
import { ErrorBox, Field, Spinner } from '../../components/ui';

const BIKE_SPEC_KEYS = ['Frame', 'Fork', 'Wheel Size', 'Drivetrain', 'Brakes', 'Weight', 'Sizes'];

const EMPTY = {
  name: '',
  slug: '',
  brand: '',
  categoryId: '',
  price: '',
  compareAtPrice: '',
  stock: 0,
  sku: '',
  shortDescription: '',
  description: '',
  specs: [],
  colors: '',
  images: [],
  featured: false,
  active: true,
};

const toForm = (p) => ({
  ...EMPTY,
  ...p,
  compareAtPrice: p.compareAtPrice ?? '',
  specs: Object.entries(p.specs || {}).map(([key, value]) => ({ key, value })),
  colors: (p.colors || []).join(', '),
});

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
      colors: form.colors.split(',').map((c) => c.trim()).filter(Boolean),
      compareAtPrice: form.compareAtPrice === '' ? null : form.compareAtPrice,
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
            <Field label="Compare-at price (₱)" hint="Original price, shown crossed out for sales">
              <input className="input" type="number" min="0" step="0.01" {...bind('compareAtPrice')} />
            </Field>
            <Field label="Stock">
              <input className="input" type="number" min="0" step="1" required {...bind('stock')} />
            </Field>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-bold">Options</h2>
            <Field label="Colors" hint="Separate with commas. Leave empty if there is only one.">
              <input className="input" placeholder="Matte Black, Forest Green" {...bind('colors')} />
            </Field>
            <Field label="URL slug" hint="Leave empty to generate from the name">
              <input className="input" {...bind('slug')} />
            </Field>
          </section>
        </div>
      </div>
    </form>
  );
}
