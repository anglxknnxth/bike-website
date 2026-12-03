import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCart } from '../../context/cartContext';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle, useFetch, useMeta } from '../../hooks';
import { ProductCarousel, productBadges } from '../../components/productCard';
import { EmptyState, Img, Paragraphs, QtyStepper, Spinner } from '../../components/ui';
import { Stars } from '../../components/stars';
import { RatingSummary, ReviewCard } from '../../components/reviewList';
import { qs } from '../../api';

function Accordion({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ink-200">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between py-5 text-left text-xs font-bold uppercase tracking-[0.15em]" aria-expanded={open}>
        {title}
        <span className={`text-lg transition ${open ? 'rotate-45' : ''}`}>+</span>
      </button>
      {open && <div className="pb-6 text-sm leading-relaxed text-ink-700">{children}</div>}
    </div>
  );
}

export default function ProductDetail() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: product, loading, error } = useFetch(`/api/products/${slug}`);
  const { add, qtyInCart } = useCart();
  const { price, settings } = useSettings();
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  useDocumentTitle(product?.name, settings.storeName);
  useMeta(
    product
      ? {
          title: product.name,
          description: product.shortDescription || product.description?.slice(0, 155),
          image: product.images?.[0],
          type: 'product',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.name,
            brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
            sku: product.sku || undefined,
            image: (product.images || []).map((u) => window.location.origin + u),
            description: product.shortDescription || product.description,
            offers: {
              '@type': 'Offer',
              priceCurrency: settings.currency || 'PHP',
              price: product.price,
              availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              url: window.location.href,
            },
          },
        }
      : {},
  );

  useEffect(() => {
    setQty(1);
    // Start on the color from the link (?color=) or the first variant that is in stock.
    const wanted = params.get('color');
    const vs = product?.variants || [];
    const first = (wanted && (vs.find((v) => v.color === wanted && v.stock > 0) || vs.find((v) => v.color === wanted))) || vs.find((v) => v.stock > 0) || vs[0];
    setColor(first?.color || '');
    setSize(first?.size || '');
    const img = first?.color && product?.colorImages?.[first.color];
    setActive(Math.max(0, img ? (product.images || []).indexOf(img) : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (loading) return <Spinner />;
  if (error || !product) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Product not found" text="It may have been removed or renamed." action={<Link to="/shop" className="btn-primary">Back to shop</Link>} />
      </div>
    );
  }

  const variants = product.variants || [];
  const images = product.images?.length ? product.images : [''];
  const colors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
  const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
  const variant = variants.find((v) => (v.color || '') === color && (v.size || '') === size) || (variants.length === 1 ? variants[0] : null);
  const stock = variant ? variant.stock : product.stock;
  const available = variant ? Math.max(0, variant.stock - qtyInCart(`${product.id}|${variant.id}`)) : 0;
  const pickColor = (c) => {
    setColor(c);
    // Show the photo of the chosen color.
    const img = product.colorImages?.[c];
    if (img && images.includes(img)) setActive(images.indexOf(img));
    // Keep the size if that combination exists, otherwise jump to an available size for this color.
    if (!variants.some((v) => v.color === c && (v.size || '') === size)) {
      const next = variants.find((v) => v.color === c && v.stock > 0) || variants.find((v) => v.color === c);
      setSize(next?.size || '');
    }
  };
  const sizeState = (sz) => {
    const v = variants.find((x) => (x.color || '') === color && x.size === sz);
    return !v ? 'missing' : v.stock > 0 ? 'ok' : 'out';
  };
  const onSale = product.compareAtPrice > product.price;
  const specs = Object.entries(product.specs || {});
  const ship = settings.shippingRates || {};
  const free = ship.freeShipping || {};
  const freeText = free.threshold ? (free.maxSubsidy ? `Up to ${price(free.maxSubsidy)} off shipping on orders over ${price(free.threshold)}` : `Free shipping on orders over ${price(free.threshold)}`) : 'Nationwide shipping';
  const contact = settings.contact || {};

  return (
    <div className="container-x py-8">
      <nav className="mb-6 text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">
        <Link to="/" className="hover:text-ink-950">Home</Link>
        <span className="mx-2">/</span>
        <Link to="/shop" className="hover:text-ink-950">Shop</Link>
        {product.category && (
          <>
            <span className="mx-2">/</span>
            <Link to={`/shop?category=${product.category.slug}`} className="hover:text-ink-950">{product.category.name}</Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        {/* Gallery: thumbnail rail + large image */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start lg:sticky lg:top-28 lg:self-start">
          {images.length > 1 && (
            <div className="no-scrollbar flex gap-3 overflow-x-auto sm:w-20 sm:flex-col sm:overflow-visible">
              {images.map((src, i) => (
                <button key={src + i} onClick={() => setActive(i)} className={`w-20 shrink-0 overflow-hidden rounded-[3px] border-2 ${i === active ? 'border-ink-950' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                  <Img src={src} alt="" className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="relative flex-1 overflow-hidden rounded-md bg-ink-100">
            <Img src={images[active]} alt={product.name} className="aspect-square w-full object-cover sm:aspect-[5/4]" />
            <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
              {productBadges(product).map((b) => (
                <span key={b.label} className={`badge shadow-sm ${b.cls}`}>{b.label}</span>
              ))}
            </div>
            {images.length > 1 && (
              <>
                <button onClick={() => setActive((active - 1 + images.length) % images.length)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-ink-950 hover:text-white" aria-label="Previous image">←</button>
                <button onClick={() => setActive((active + 1) % images.length)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-ink-950 hover:text-white" aria-label="Next image">→</button>
              </>
            )}
          </div>
        </div>

        {/* Info */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          {product.brand && <p className="eyebrow">{product.brand}</p>}
          <h1 className="heading mt-2 text-4xl sm:text-5xl">{product.name}</h1>
          {product.ratingCount > 0 && (
            <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm hover:underline">
              <Stars value={product.rating} /> {product.rating.toFixed(1)} · {product.ratingCount} review{product.ratingCount === 1 ? '' : 's'}
            </a>
          )}
          {product.shortDescription && <p className="mt-4 text-ink-600">{product.shortDescription}</p>}

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className={`text-3xl font-extrabold ${onSale ? 'text-brand-600' : ''}`}>{price(product.price)}</span>
            {onSale && (
              <>
                <span className="text-lg text-ink-400 line-through">{price(product.compareAtPrice)}</span>
                <span className="badge bg-brand-500 text-white">Save {price(product.compareAtPrice - product.price)}</span>
              </>
            )}
          </div>
          <p className={`mt-3 flex items-center gap-2 text-sm font-semibold ${stock > 0 ? (stock <= 3 ? 'text-amber-600' : 'text-emerald-700') : 'text-red-600'}`}>
            <span className="h-2 w-2 rounded-full bg-current" />
            {!variant ? 'Choose an option' : stock > 0 ? (stock <= 3 ? `Only ${stock} left in this option` : 'In stock, ready to ship') : product.stock > 0 ? 'This option is sold out' : 'Sold out'}
          </p>

          {colors.length > 0 && (
            <div className="mt-8">
              <p className="label">
                Color: <span className="font-normal normal-case tracking-normal text-ink-900">{color}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => {
                  const out = !variants.some((v) => v.color === c && v.stock > 0);
                  return (
                    <button key={c} onClick={() => pickColor(c)} aria-pressed={color === c} className={`rounded-[3px] border px-4 py-2.5 text-sm font-semibold ${color === c ? 'border-ink-950 bg-ink-950 text-white' : 'border-ink-300 hover:border-ink-950'} ${out ? 'line-through opacity-50' : ''}`}>
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="mt-6">
              <p className="label">
                Size: <span className="font-normal normal-case tracking-normal text-ink-900">{size || 'Choose a size'}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {sizes.map((sz) => {
                  const st = sizeState(sz);
                  return (
                    <button
                      key={sz}
                      disabled={st === 'missing'}
                      onClick={() => setSize(sz)}
                      aria-pressed={size === sz}
                      title={st === 'out' ? 'Sold out' : st === 'missing' ? 'Not available in this color' : undefined}
                      className={`min-w-14 rounded-[3px] border px-4 py-2.5 text-sm font-semibold ${size === sz ? 'border-ink-950 bg-ink-950 text-white' : 'border-ink-300 hover:border-ink-950'} ${st !== 'ok' ? 'line-through opacity-40' : ''} disabled:cursor-not-allowed`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 flex gap-3">
            <QtyStepper value={Math.min(qty, Math.max(1, available))} max={Math.max(1, available)} onChange={setQty} />
            <button className="btn-primary flex-1 py-4" disabled={available <= 0} onClick={() => add(product, qty, variant)}>
              {!variant ? 'Choose an option' : stock <= 0 ? 'Sold out' : available <= 0 ? 'All stock in your bag' : 'Add to cart'}
            </button>
          </div>
          <button
            className="btn-accent mt-3 w-full py-4"
            disabled={!variant || stock <= 0}
            onClick={() => {
              if (available > 0) add(product, qty, variant, { silent: true, openDrawer: false });
              navigate('/checkout');
            }}
          >
            Buy it now
          </button>

          <ul className="mt-8 space-y-3 border-y border-ink-200 py-6 text-sm">
            <li className="flex gap-3"><span aria-hidden="true">🔧</span> Assembled, tuned and test ridden by our mechanics</li>
            <li className="flex gap-3"><span aria-hidden="true">🚚</span> {freeText}{ship.pickup?.enabled ? ' · free store pickup' : ''}</li>
            <li className="flex gap-3"><span aria-hidden="true">🔒</span> Secure card payment through Stripe</li>
          </ul>

          <div>
            <Accordion title="Description" defaultOpen>
              <Paragraphs text={product.description} />
            </Accordion>
            {specs.length > 0 && (
              <Accordion title="Specifications">
                <dl className="divide-y divide-ink-100">
                  {specs.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-5 gap-4 py-2.5">
                      <dt className="col-span-2 font-semibold text-ink-500">{k}</dt>
                      <dd className="col-span-3 text-ink-900">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Accordion>
            )}
            <Accordion title="Shipping & returns">
              <p>
                We ship from {ship.origin || 'our shop'}. The fee depends on your location and the size of the items, and is shown at checkout before you pay. {freeText}.{ship.pickup?.enabled ? ' Store pickup is free.' : ''} Bikes ship
                mostly assembled with simple instructions for the final steps. Contact us within 7 days of delivery if something is wrong with your order.
              </p>
            </Accordion>
            <Accordion title="Need help?">
              <p>Not sure about sizing or which bike fits your riding? Talk to our team.</p>
              <p className="mt-2">
                {contact.phone && <a href={`tel:${contact.phone}`} className="font-semibold underline">{contact.phone}</a>}
                {contact.phone && contact.email && ' · '}
                {contact.email && <a href={`mailto:${contact.email}`} className="font-semibold underline">{contact.email}</a>}
              </p>
            </Accordion>
          </div>
        </div>
      </div>

      <ProductReviews productId={product.id} />

      {product.related?.length > 0 && (
        <section className="mt-24">
          <p className="eyebrow">More to ride</p>
          <h2 className="heading mb-8 mt-2 text-4xl sm:text-5xl">You might also like</h2>
          <ProductCarousel products={product.related} />
        </section>
      )}
    </div>
  );
}

function ProductReviews({ productId }) {
  const [rating, setRating] = useState(0);
  const { data } = useFetch(`/api/reviews${qs({ productId, rating })}`);
  return (
    <section id="reviews" className="mt-24 scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Verified purchases</p>
          <h2 className="heading mt-2 text-4xl sm:text-5xl">Reviews</h2>
        </div>
        <Link to="/account?tab=reviews" className="btn-outline btn-sm">Bought this? Write a review</Link>
      </div>
      {!data ? (
        <Spinner />
      ) : !data.summary.count ? (
        <p className="mt-6 text-ink-500">No reviews yet. Be the first to share how it rides.</p>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[320px_1fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <RatingSummary summary={data.summary} rating={rating} onRating={setRating} />
          </div>
          <div>{data.reviews.map((r) => <ReviewCard key={r.id} review={r} />)}</div>
        </div>
      )}
    </section>
  );
}
