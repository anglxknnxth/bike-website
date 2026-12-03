import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/cartContext';
import { useSettings } from '../context/settingsContext';
import { Img } from './ui';
import { Stars } from './stars';

const NEW_DAYS = 30;

// Map common color names to swatch colors; unknown names fall back to grey.
const SWATCH = {
  black: '#111', white: '#f5f5f5', red: '#d32f2f', blue: '#1e63c4', green: '#2e7d32', yellow: '#f9c513', orange: '#ef6c00',
  pink: '#ec4899', magenta: '#c2185b', violet: '#6d28d9', purple: '#6d28d9', teal: '#0f8b8d', olive: '#6b7f2a', brown: '#6d4c41',
  sand: '#d8c3a0', silver: '#bdbdbd', lime: '#84cc16', sky: '#38bdf8', clear: '#e5e7eb', pearl: '#efece6', midnight: '#1e2a5a', earth: '#6d4c41',
  forest: '#2e5d34', ocean: '#1565c0', sunset: '#f57c00', racing: '#c62828', stealth: '#222', sunny: '#f9c513',
};
const swatchFor = (name) => {
  const words = name.toLowerCase().split(/\s+/);
  return SWATCH[words.find((w) => SWATCH[w])] || '#9ca3af';
};

export function productBadges(product) {
  const badges = [];
  const onSale = product.compareAtPrice > product.price;
  if (product.stock <= 0) badges.push({ label: 'Sold out', cls: 'bg-ink-950 text-white' });
  if (onSale) badges.push({ label: `Sale -${Math.round((1 - product.price / product.compareAtPrice) * 100)}%`, cls: 'bg-brand-500 text-white' });
  if (product.createdAt && Date.now() - new Date(product.createdAt).getTime() < NEW_DAYS * 864e5 && product.stock > 0) badges.push({ label: 'New', cls: 'bg-white text-ink-950' });
  if (product.stock > 0 && product.stock <= 3) badges.push({ label: `Only ${product.stock} left`, cls: 'bg-amber-300 text-ink-950' });
  return badges;
}

export default function ProductCard({ product }) {
  const { add } = useCart();
  const { price } = useSettings();
  const onSale = product.compareAtPrice > product.price;
  const soldOut = product.stock <= 0;
  const colors = product.colors || [];
  const needsColor = (product.variants || []).length > 1 || colors.length > 1;
  const [first, second] = product.images || [];
  const [hoverColor, setHoverColor] = useState('');
  const colorImage = hoverColor ? product.colorImages?.[hoverColor] : '';

  return (
    <div className="group flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative block overflow-hidden rounded-md bg-ink-100">
        <Img src={first} alt={product.name} className={`aspect-square w-full object-cover transition duration-700 ${second ? 'group-hover:opacity-0' : 'group-hover:scale-105'}`} />
        {second && <Img src={second} alt="" className="absolute inset-0 aspect-square w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />}
        {colorImage && <Img src={colorImage} alt={`${product.name} in ${hoverColor}`} className="absolute inset-0 aspect-square w-full object-cover" />}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {productBadges(product).map((b) => (
            <span key={b.label} className={`badge shadow-sm ${b.cls}`}>{b.label}</span>
          ))}
        </div>
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        {colors.length > 0 && (
          <div className="mb-2 flex gap-1.5">
            {colors.slice(0, 5).map((c) => (
              <Link
                key={c}
                to={`/product/${product.slug}?color=${encodeURIComponent(c)}`}
                title={c}
                aria-label={`${product.name} in ${c}`}
                onMouseEnter={() => setHoverColor(c)}
                onMouseLeave={() => setHoverColor('')}
                onFocus={() => setHoverColor(c)}
                onBlur={() => setHoverColor('')}
                className={`h-4 w-4 rounded-full border ${hoverColor === c ? 'border-ink-950 ring-2 ring-ink-950 ring-offset-1' : 'border-ink-300'}`}
                style={{ background: swatchFor(c) }}
              />
            ))}
          </div>
        )}
        <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-ink-400">{product.brand || product.category?.name}</p>
        {product.ratingCount > 0 && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
            <Stars value={product.rating} size="h-3.5 w-3.5" /> {product.rating.toFixed(1)} ({product.ratingCount})
          </p>
        )}
        <Link to={`/product/${product.slug}`} className="mt-1 text-[15px] font-semibold leading-snug hover:text-brand-600">
          {product.name}
        </Link>
        <div className="mt-2 flex items-baseline gap-2">
          <span className={`font-bold ${onSale ? 'text-brand-600' : ''}`}>{price(product.price)}</span>
          {onSale && <span className="text-sm text-ink-400 line-through">{price(product.compareAtPrice)}</span>}
        </div>
        <div className="mt-auto pt-4">
          {needsColor ? (
            <Link to={`/product/${product.slug}`} className="btn-outline btn-sm w-full">
              Choose options
            </Link>
          ) : (
            <button className="btn-primary btn-sm w-full" disabled={soldOut} onClick={() => add(product, 1)}>
              {soldOut ? 'Sold out' : 'Add to cart'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, cols = 4 }) {
  const colClass = cols === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4';
  return (
    <div className={`grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 ${colClass}`}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

/** Horizontal, snap-scrolling product row with arrow buttons. */
export function ProductCarousel({ products }) {
  const ref = useRef(null);
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };
  const arrow = 'absolute top-[30%] z-10 hidden h-11 w-11 items-center justify-center rounded-full border border-ink-200 bg-white shadow-md transition hover:bg-ink-950 hover:text-white md:flex';
  return (
    <div className="relative">
      <button className={`${arrow} -left-5`} onClick={() => scroll(-1)} aria-label="Previous products">←</button>
      <div ref={ref} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:gap-6">
        {products.map((p) => (
          <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <button className={`${arrow} -right-5`} onClick={() => scroll(1)} aria-label="Next products">→</button>
    </div>
  );
}
