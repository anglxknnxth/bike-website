import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { Img } from './ui';

export default function ProductCard({ product }) {
  const { add } = useCart();
  const { price } = useSettings();
  const onSale = product.compareAtPrice && product.compareAtPrice > product.price;
  const soldOut = product.stock <= 0;
  const needsColor = (product.colors || []).length > 1;

  return (
    <div className="group relative flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative block overflow-hidden rounded-2xl bg-ink-50">
        <Img src={product.images?.[0]} alt={product.name} className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {onSale && <span className="badge bg-brand-500 text-white">Sale</span>}
          {soldOut && <span className="badge bg-ink-900 text-white">Sold out</span>}
          {!soldOut && product.stock <= 3 && <span className="badge bg-white/90 text-ink-900">Only {product.stock} left</span>}
        </div>
      </Link>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-400">{product.category?.name || product.brand}</p>
        <Link to={`/product/${product.slug}`} className="mt-0.5 font-display text-base font-bold leading-snug hover:text-brand-600">
          {product.name}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <span className="text-lg font-bold">{price(product.price)}</span>
            {onSale && <span className="ml-2 text-sm text-ink-400 line-through">{price(product.compareAtPrice)}</span>}
          </div>
          {needsColor ? (
            <Link to={`/product/${product.slug}`} className="btn-outline btn-sm">
              Options
            </Link>
          ) : (
            <button className="btn-dark btn-sm" disabled={soldOut} onClick={() => add(product, 1, product.colors?.[0] || '')}>
              Add to cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products }) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
