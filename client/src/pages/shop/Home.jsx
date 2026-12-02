import { Link } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import { ProductGrid } from '../../components/ProductCard';
import { Img, Spinner } from '../../components/ui';

const FEATURE_ICONS = ['🚚', '🔧', '🔒', '🛡️', '⭐', '💬'];

function SmartLink({ to, className, children }) {
  if (!to) return null;
  return /^https?:\/\//.test(to) ? (
    <a href={to} className={className} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

export default function Home() {
  const { settings } = useSettings();
  const hero = settings.hero || {};
  const { data: categories } = useFetch('/api/categories');
  const { data: featured, loading } = useFetch('/api/products?featured=1&limit=8');
  const { data: newest } = useFetch('/api/products?sort=newest&limit=4');
  useDocumentTitle(settings.seo?.title ? '' : settings.tagline, settings.seo?.title || settings.storeName);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        {hero.image && <img src={hero.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/70 to-transparent" />
        <div className="container-x relative flex min-h-[560px] flex-col justify-center py-20 lg:min-h-[640px]">
          {hero.eyebrow && <p className="mb-4 inline-flex w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-brand-300 backdrop-blur">{hero.eyebrow}</p>}
          <h1 className="max-w-2xl text-5xl font-black leading-[1.05] sm:text-6xl lg:text-7xl">{hero.title}</h1>
          {hero.subtitle && <p className="mt-6 max-w-xl text-lg text-ink-200">{hero.subtitle}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <SmartLink to={hero.ctaLink} className="btn-primary px-7 py-3 text-base">
              {hero.ctaText || 'Shop now'}
            </SmartLink>
            {hero.secondaryText && (
              <SmartLink to={hero.secondaryLink} className="btn border border-white/30 px-7 py-3 text-base text-white hover:bg-white hover:text-ink-900">
                {hero.secondaryText}
              </SmartLink>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      {(settings.features || []).length > 0 && (
        <section className="border-b border-ink-100 bg-ink-50">
          <div className="container-x grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
            {settings.features.map((f, i) => (
              <div key={i} className="flex gap-3">
                <span className="text-2xl" aria-hidden="true">{FEATURE_ICONS[i % FEATURE_ICONS.length]}</span>
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-sm text-ink-500">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      {categories?.length > 0 && (
        <section className="container-x py-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Find your ride</p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Shop by category</h2>
            </div>
            <Link to="/shop" className="hidden text-sm font-semibold hover:text-brand-600 sm:block">
              View all products →
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:gap-6">
            {categories.map((c) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className="group relative overflow-hidden rounded-3xl bg-ink-100">
                <Img src={c.image} alt={c.name} className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-ink-950/10 to-transparent" />
                <div className="absolute bottom-0 left-0 p-4 text-white sm:p-6">
                  <p className="font-display text-lg font-extrabold sm:text-2xl">{c.name}</p>
                  <p className="text-xs text-ink-200 sm:text-sm">{c.productCount} products</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured products */}
      <section className="container-x pb-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Staff picks</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Featured</h2>
          </div>
          <Link to="/shop" className="text-sm font-semibold hover:text-brand-600">
            Shop all →
          </Link>
        </div>
        <div className="mt-10">{loading ? <Spinner /> : <ProductGrid products={featured || []} />}</div>
      </section>

      {/* Banners */}
      {(settings.banners || []).length > 0 && (
        <section className="container-x grid gap-6 pb-20 md:grid-cols-2">
          {settings.banners.map((b, i) => (
            <div key={i} className="relative overflow-hidden rounded-3xl bg-ink-900 text-white">
              {b.image && <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
              <div className="absolute inset-0 bg-gradient-to-r from-ink-950/90 to-ink-950/20" />
              <div className="relative flex min-h-72 flex-col justify-end p-8">
                <h3 className="text-3xl font-extrabold">{b.title}</h3>
                {b.text && <p className="mt-2 max-w-sm text-ink-200">{b.text}</p>}
                {b.link && (
                  <SmartLink to={b.link} className="btn mt-5 w-fit bg-white text-ink-900 hover:bg-brand-500 hover:text-white">
                    {b.ctaText || 'Shop now'}
                  </SmartLink>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* New arrivals */}
      {newest?.length > 0 && (
        <section className="container-x">
          <h2 className="text-3xl font-extrabold sm:text-4xl">New arrivals</h2>
          <div className="mt-10">
            <ProductGrid products={newest} />
          </div>
        </section>
      )}
    </>
  );
}
