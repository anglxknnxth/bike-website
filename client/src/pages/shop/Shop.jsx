import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import { ProductGrid } from '../../components/ProductCard';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A to Z' },
];

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const { settings } = useSettings();
  const category = params.get('category') || '';
  const q = params.get('q') || '';
  const sort = params.get('sort') || 'newest';
  const min = params.get('min') || '';
  const max = params.get('max') || '';
  const inStock = params.get('inStock') || '';

  const { data: categories } = useFetch('/api/categories');
  const { data: products, loading, error, reload } = useFetch(`/api/products${qs({ category, q, sort, min, max, inStock })}`);
  const current = categories?.find((c) => c.slug === category);
  useDocumentTitle(current?.name || (q ? `Search: ${q}` : 'Shop'), settings.storeName);

  const [priceDraft, setPriceDraft] = useState({ min, max });
  const [search, setSearch] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    setPriceDraft({ min, max });
  }, [min, max]);
  useEffect(() => { setSearch(q); }, [q]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next);
  };

  const filters = (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink-400">Categories</p>
        <ul className="space-y-1">
          <li>
            <button onClick={() => update({ category: '' })} className={`flex w-full justify-between rounded-xl px-3 py-2 text-left text-sm ${!category ? 'bg-ink-900 font-semibold text-white' : 'hover:bg-ink-50'}`}>
              All products
            </button>
          </li>
          {(categories || []).map((c) => (
            <li key={c.id}>
              <button
                onClick={() => update({ category: c.slug })}
                className={`flex w-full justify-between rounded-xl px-3 py-2 text-left text-sm ${category === c.slug ? 'bg-ink-900 font-semibold text-white' : 'hover:bg-ink-50'}`}
              >
                {c.name}
                <span className={category === c.slug ? 'text-ink-300' : 'text-ink-400'}>{c.productCount}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          update(priceDraft);
        }}
      >
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink-400">Price</p>
        <div className="flex items-center gap-2">
          <input type="number" min="0" placeholder="Min" className="input" value={priceDraft.min} onChange={(e) => setPriceDraft((d) => ({ ...d, min: e.target.value }))} />
          <span className="text-ink-400">to</span>
          <input type="number" min="0" placeholder="Max" className="input" value={priceDraft.max} onChange={(e) => setPriceDraft((d) => ({ ...d, max: e.target.value }))} />
        </div>
        <button className="btn-outline btn-sm mt-3 w-full">Apply price</button>
      </form>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={Boolean(inStock)} onChange={(e) => update({ inStock: e.target.checked ? '1' : '' })} />
        In stock only
      </label>
      {(category || q || min || max || inStock) && (
        <button onClick={() => setParams({})} className="text-sm font-semibold text-brand-600 hover:underline">
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="container-x py-10">
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold">{current?.name || (q ? `Results for "${q}"` : 'All products')}</h1>
        {current?.description && <p className="mt-2 max-w-2xl text-ink-500">{current.description}</p>}
      </div>

      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">{filters}</aside>
        <div>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <form
              className="min-w-48 flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                update({ q: search.trim() });
              }}
            >
              <input className="input rounded-full" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
            </form>
            <button className="btn-outline lg:hidden" onClick={() => setFiltersOpen((v) => !v)}>
              Filters
            </button>
            <select className="input w-auto rounded-full" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {filtersOpen && <div className="card mb-6 p-5 lg:hidden">{filters}</div>}

          {error ? (
            <ErrorBox error={error} onRetry={reload} />
          ) : loading && !products ? (
            <Spinner />
          ) : products?.length ? (
            <>
              <p className="mb-6 text-sm text-ink-500">{products.length} products</p>
              <ProductGrid products={products} />
            </>
          ) : (
            <EmptyState title="No products found" text="Try a different search or clear the filters." action={<button className="btn-dark" onClick={() => setParams({})}>Clear filters</button>} />
          )}
        </div>
      </div>
    </div>
  );
}
