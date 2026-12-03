import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import { ProductGrid } from '../../components/ProductCard';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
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
  const sale = params.get('sale') || '';

  const { data: categories } = useFetch('/api/categories');
  const { data: products, loading, error, reload } = useFetch(`/api/products${qs({ category, q, sort, min, max, inStock, sale })}`);
  const current = categories?.find((c) => c.slug === category);
  const title = current?.name || (q ? `Results for "${q}"` : sale ? 'Sale' : 'All products');
  useDocumentTitle(current?.name || (q ? `Search: ${q}` : sale ? 'Sale' : 'Shop'), settings.storeName);

  const [priceDraft, setPriceDraft] = useState({ min, max });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cols, setCols] = useState(() => Number(localStorage.getItem('shop_cols')) || 4);
  useEffect(() => {
    setPriceDraft({ min, max });
  }, [min, max]);
  useEffect(() => {
    setFiltersOpen(false);
  }, [params]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next);
  };
  const setColumns = (n) => {
    setCols(n);
    localStorage.setItem('shop_cols', String(n));
  };
  const activeFilters = [category, q, min, max, inStock, sale].filter(Boolean).length;
  const head = 'mb-4 text-xs font-bold uppercase tracking-[0.18em]';

  const filters = (
    <div className="space-y-10">
      <div>
        <p className={head}>Category</p>
        <ul className="space-y-0.5">
          <li>
            <button onClick={() => update({ category: '' })} className={`w-full py-1.5 text-left text-sm ${!category ? 'font-bold text-ink-950 underline underline-offset-4' : 'text-ink-600 hover:text-ink-950'}`}>
              All products
            </button>
          </li>
          {(categories || []).map((c) => (
            <li key={c.id}>
              <button onClick={() => update({ category: c.slug })} className={`flex w-full justify-between py-1.5 text-left text-sm ${category === c.slug ? 'font-bold text-ink-950 underline underline-offset-4' : 'text-ink-600 hover:text-ink-950'}`}>
                {c.name}
                <span className="text-ink-400 no-underline">{c.productCount}</span>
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
        <p className={head}>Price</p>
        <div className="flex items-center gap-2">
          <input type="number" min="0" placeholder="Min" className="input" value={priceDraft.min} onChange={(e) => setPriceDraft((d) => ({ ...d, min: e.target.value }))} />
          <span className="text-ink-400">to</span>
          <input type="number" min="0" placeholder="Max" className="input" value={priceDraft.max} onChange={(e) => setPriceDraft((d) => ({ ...d, max: e.target.value }))} />
        </div>
        <button className="btn-outline btn-sm mt-3 w-full">Apply price</button>
      </form>
      <div>
        <p className={head}>Availability</p>
        <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-ink-950" checked={Boolean(inStock)} onChange={(e) => update({ inStock: e.target.checked ? '1' : '' })} />
          In stock only
        </label>
        <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-ink-950" checked={Boolean(sale)} onChange={(e) => update({ sale: e.target.checked ? '1' : '' })} />
          On sale
        </label>
      </div>
      {activeFilters > 0 && (
        <button onClick={() => setParams({})} className="text-xs font-bold uppercase tracking-[0.15em] text-brand-600 underline underline-offset-4">
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Category banner */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        {current?.image && <img src={current.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 to-transparent" />
        <div className="container-x relative py-14 sm:py-20">
          <nav className="text-xs font-semibold uppercase tracking-[0.12em] text-white/60">
            <Link to="/" className="hover:text-white">Home</Link>
            <span className="mx-2">/</span>
            <Link to="/shop" className="hover:text-white">Shop</Link>
          </nav>
          <h1 className="heading mt-3 text-5xl sm:text-7xl">{title}</h1>
          {current?.description && <p className="mt-3 max-w-xl text-white/80">{current.description}</p>}
        </div>
      </section>

      <div className="container-x py-10">
        {/* Toolbar */}
        <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-ink-200 pb-5">
          <button className="btn-outline btn-sm lg:hidden" onClick={() => setFiltersOpen(true)}>
            Filters{activeFilters ? ` (${activeFilters})` : ''}
          </button>
          <p className="text-sm text-ink-500">{products ? `${products.length} products` : ''}</p>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-1 lg:flex" role="group" aria-label="Grid columns">
              {[3, 4].map((n) => (
                <button key={n} onClick={() => setColumns(n)} className={`rounded-[3px] px-2.5 py-1.5 text-xs font-bold ${cols === n ? 'bg-ink-950 text-white' : 'text-ink-500 hover:bg-ink-100'}`} aria-pressed={cols === n}>
                  {n} cols
                </button>
              ))}
            </div>
            <select className="input w-auto py-2 text-xs font-semibold uppercase tracking-wide" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  Sort: {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <aside className="hidden lg:block">{filters}</aside>
          <div>
            {error ? (
              <ErrorBox error={error} onRetry={reload} />
            ) : loading && !products ? (
              <Spinner />
            ) : products?.length ? (
              <div className={loading ? 'opacity-60 transition' : 'transition'}>
                <ProductGrid products={products} cols={cols} />
              </div>
            ) : (
              <EmptyState title="No products found" text="Try a different search or clear the filters." action={<button className="btn-primary" onClick={() => setParams({})}>Clear filters</button>} />
            )}
          </div>
        </div>
      </div>

      {/* Mobile filter drawer */}
      <div className={`fixed inset-0 z-50 lg:hidden ${filtersOpen ? '' : 'pointer-events-none'}`} aria-hidden={!filtersOpen}>
        <div className={`absolute inset-0 bg-black/40 transition-opacity ${filtersOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setFiltersOpen(false)} />
        <aside className={`absolute left-0 top-0 h-full w-full max-w-xs overflow-y-auto bg-white p-6 transition-transform duration-300 ${filtersOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-8 flex items-center justify-between">
            <p className="heading text-2xl">Filters</p>
            <button onClick={() => setFiltersOpen(false)} className="p-2 text-lg" aria-label="Close filters">✕</button>
          </div>
          {filters}
        </aside>
      </div>
    </>
  );
}
