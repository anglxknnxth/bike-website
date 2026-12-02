import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import ProductCard from '../../components/ProductCard';
import { EmptyState, Img, Paragraphs, QtyStepper, Spinner } from '../../components/ui';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: product, loading, error } = useFetch(`/api/products/${slug}`);
  const { add, items } = useCart();
  const { price, settings } = useSettings();
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [color, setColor] = useState('');
  useDocumentTitle(product?.name, settings.storeName);

  useEffect(() => {
    setActive(0);
    setQty(1);
    setColor(product?.colors?.[0] || '');
  }, [product]);

  if (loading) return <Spinner />;
  if (error || !product) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Product not found" text="It may have been removed or renamed." action={<Link to="/shop" className="btn-primary">Back to shop</Link>} />
      </div>
    );
  }

  const inCart = items.filter((i) => i.productId === product.id).reduce((s, i) => s + i.qty, 0);
  const available = Math.max(0, product.stock - inCart);
  const onSale = product.compareAtPrice && product.compareAtPrice > product.price;
  const images = product.images?.length ? product.images : [''];
  const specs = Object.entries(product.specs || {});

  return (
    <div className="container-x py-10">
      <nav className="mb-6 text-sm text-ink-500">
        <Link to="/shop" className="hover:text-ink-900">Shop</Link>
        {product.category && (
          <>
            <span className="mx-2">/</span>
            <Link to={`/shop?category=${product.category.slug}`} className="hover:text-ink-900">{product.category.name}</Link>
          </>
        )}
        <span className="mx-2">/</span>
        <span className="text-ink-900">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Gallery */}
        <div>
          <div className="overflow-hidden rounded-3xl bg-ink-50">
            <Img src={images[active]} alt={product.name} className="aspect-[4/3] w-full object-cover" />
          </div>
          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-5 gap-3">
              {images.map((src, i) => (
                <button key={src + i} onClick={() => setActive(i)} className={`overflow-hidden rounded-xl border-2 ${i === active ? 'border-brand-500' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  <Img src={src} alt="" className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          {product.brand && <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">{product.brand}</p>}
          <h1 className="mt-2 text-4xl font-black leading-tight">{product.name}</h1>
          {product.shortDescription && <p className="mt-3 text-lg text-ink-600">{product.shortDescription}</p>}

          <div className="mt-6 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold">{price(product.price)}</span>
            {onSale && (
              <>
                <span className="text-lg text-ink-400 line-through">{price(product.compareAtPrice)}</span>
                <span className="badge bg-brand-100 text-brand-700">Save {price(product.compareAtPrice - product.price)}</span>
              </>
            )}
          </div>

          <p className={`mt-3 text-sm font-medium ${product.stock > 0 ? (product.stock <= 3 ? 'text-amber-600' : 'text-emerald-600') : 'text-red-600'}`}>
            {product.stock > 0 ? (product.stock <= 3 ? `Only ${product.stock} left in stock` : 'In stock, ready to ship') : 'Sold out'}
          </p>

          {product.colors?.length > 0 && (
            <div className="mt-8">
              <p className="label">
                Color: <span className="font-normal text-ink-500">{color}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button key={c} onClick={() => setColor(c)} className={`rounded-full border px-4 py-2 text-sm ${color === c ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 hover:border-ink-900'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <QtyStepper value={Math.min(qty, Math.max(1, available))} max={Math.max(1, available)} onChange={setQty} />
            <button className="btn-dark flex-1 py-3" disabled={available <= 0} onClick={() => add(product, qty, color)}>
              {product.stock <= 0 ? 'Sold out' : available <= 0 ? 'All stock in cart' : 'Add to cart'}
            </button>
          </div>
          <button
            className="btn-primary mt-3 w-full py-3"
            disabled={product.stock <= 0}
            onClick={() => {
              if (available > 0) add(product, qty, color, { silent: true, openDrawer: false });
              navigate('/checkout');
            }}
          >
            Buy now
          </button>

          <div className="mt-8 grid grid-cols-3 gap-3 text-center text-xs text-ink-600">
            <div className="rounded-2xl bg-ink-50 p-3">🔧<br />Shop assembled</div>
            <div className="rounded-2xl bg-ink-50 p-3">🚚<br />Nationwide shipping</div>
            <div className="rounded-2xl bg-ink-50 p-3">🔒<br />Secure checkout</div>
          </div>
        </div>
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-2xl font-extrabold">Overview</h2>
          <Paragraphs text={product.description} className="mt-4 leading-relaxed text-ink-700" />
        </div>
        {specs.length > 0 && (
          <div>
            <h2 className="text-2xl font-extrabold">Specifications</h2>
            <dl className="mt-4 divide-y divide-ink-100 rounded-2xl border border-ink-100">
              {specs.map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-4 px-5 py-3 text-sm">
                  <dt className="font-medium text-ink-500">{k}</dt>
                  <dd className="col-span-2">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      {product.related?.length > 0 && (
        <section className="mt-20">
          <h2 className="text-2xl font-extrabold">You might also like</h2>
          <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {product.related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
