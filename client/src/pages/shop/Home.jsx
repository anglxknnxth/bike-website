import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { qs } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle, useFetch, useMeta } from '../../hooks';
import { ProductCarousel } from '../../components/productCard';
import { Img, Spinner } from '../../components/ui';
import { Stars } from '../../components/stars';

export function SmartLink({ to, className, children, edit }) {
  if (!to) return null;
  return /^https?:\/\//.test(to) ? (
    <a href={to} className={className} target="_blank" rel="noreferrer" data-edit={edit}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className} data-edit={edit}>
      {children}
    </Link>
  );
}

// Line icons for the selling-points strip, picked in order.
const USP_ICONS = [
  'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z',
  'M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z',
  'M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z',
  'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4',
  'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z',
];

// ---------- hero slider ----------
function HeroSlider({ slides }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const go = useCallback((n) => setIndex((n + count) % count), [count]);

  // Admin preview: focusing a slide's field shows that slide and pauses the slideshow.
  useEffect(() => {
    const onFocus = (e) => {
      const m = /^home\.slides\.(\d+)/.exec(e.detail || '');
      if (m && Number(m[1]) < count) {
        setIndex(Number(m[1]));
        setPaused(true);
      }
    };
    window.addEventListener('preview:focus', onFocus);
    return () => window.removeEventListener('preview:focus', onFocus);
  }, [count]);

  useEffect(() => {
    if (paused || count < 2) return undefined;
    const t = setTimeout(() => go(index + 1), 6000);
    return () => clearTimeout(t);
  }, [index, paused, count, go]);

  if (!count) return null;
  return (
    <section className="relative h-[78vh] min-h-[520px] max-h-[820px] overflow-hidden bg-ink-950 text-white" aria-roledescription="carousel">
      {slides.map((s, i) => (
        <div key={i} data-edit={`home.slides.${i}`} className={`absolute inset-0 transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`} aria-hidden={i !== index}>
          {s.image && <img src={s.image} alt="" data-edit={`home.slides.${i}.image`} className={`h-full w-full object-cover transition-transform duration-[7000ms] ease-out ${i === index ? 'scale-105' : 'scale-100'}`} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
          <div className="container-x absolute inset-x-0 bottom-0 pb-20 sm:pb-24">
            {s.eyebrow && <p className="eyebrow text-brand-400" data-edit={`home.slides.${i}.eyebrow`}>{s.eyebrow}</p>}
            <h2 className="heading mt-3 max-w-4xl text-5xl sm:text-7xl lg:text-8xl" data-edit={`home.slides.${i}.title`}>{s.title}</h2>
            {s.subtitle && <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg" data-edit={`home.slides.${i}.subtitle`}>{s.subtitle}</p>}
            {s.ctaLink && (
              <SmartLink to={s.ctaLink} className="btn-light mt-8" edit={`home.slides.${i}.ctaText`}>
                {s.ctaText || 'Shop now'}
              </SmartLink>
            )}
          </div>
        </div>
      ))}
      {count > 1 && (
        <div className="container-x absolute inset-x-0 bottom-6 flex items-center gap-4">
          <div className="flex flex-1 gap-2">
            {slides.map((_, i) => (
              <button key={i} onClick={() => go(i)} className="group h-6 flex-1 max-w-24" aria-label={`Go to slide ${i + 1}`}>
                <span className="block h-[3px] overflow-hidden bg-white/30">
                  <span key={`${index}-${paused}`} className={`block h-full bg-white ${i < index ? 'w-full' : i === index ? (paused ? 'w-full' : 'animate-[grow_6s_linear_forwards]') : 'w-0'}`} />
                </span>
              </button>
            ))}
          </div>
          <button onClick={() => setPaused((p) => !p)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 text-xs hover:bg-white hover:text-ink-950" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>
            {paused ? '▶' : '❚❚'}
          </button>
          <button onClick={() => go(index - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 hover:bg-white hover:text-ink-950" aria-label="Previous slide">←</button>
          <button onClick={() => go(index + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 hover:bg-white hover:text-ink-950" aria-label="Next slide">→</button>
        </div>
      )}
    </section>
  );
}

function SectionHead({ eyebrow, title, link, linkText, edit }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow" data-edit={edit && `${edit}.subtitle`}>{eyebrow}</p>}
        <h2 className="heading mt-2 text-4xl sm:text-5xl" data-edit={edit && `${edit}.title`}>{title}</h2>
      </div>
      {link && (
        <Link to={link} data-edit={edit && `${edit}.ctaText`} className="shrink-0 text-xs font-bold uppercase tracking-[0.15em] underline underline-offset-[6px] hover:text-brand-600">
          {linkText || 'View all'}
        </Link>
      )}
    </div>
  );
}

// ---------- product rows ----------
function rowQuery(source) {
  if (source === 'featured') return { api: { featured: 1 }, link: '/shop' };
  if (source === 'new') return { api: { sort: 'newest' }, link: '/shop?sort=newest' };
  if (source === 'sale') return { api: { sale: 1 }, link: '/shop?sale=1' };
  return { api: { category: source }, link: `/shop?category=${source}` };
}

function ProductRow({ row, edit }) {
  const { api, link } = rowQuery(row.source || 'featured');
  const { data, loading } = useFetch(`/api/products${qs({ ...api, limit: 12 })}`);
  if (!loading && !data?.length) return null;
  return (
    <section className="container-x py-14" data-edit={edit}>
      <SectionHead eyebrow={row.subtitle} title={row.title} link={link} linkText={row.ctaText || 'Explore range'} edit={edit} />
      {loading ? <Spinner /> : <ProductCarousel products={data} />}
    </section>
  );
}

export default function Home() {
  const { settings } = useSettings();
  const home = settings.home || {};
  const { data: categories } = useFetch('/api/categories');
  useDocumentTitle(settings.seo?.title ? '' : settings.tagline, settings.seo?.title || settings.storeName);
  useMeta({ title: settings.seo?.title || settings.storeName, description: settings.seo?.description || settings.tagline, image: settings.home?.slides?.[0]?.image });
  const rows = home.rows || [];
  const services = home.services;

  return (
    <>
      <HeroSlider slides={home.slides || []} />

      {/* Selling points */}
      {(settings.features || []).length > 0 && (
        <section className="border-b border-ink-200">
          <div className="container-x grid grid-cols-2 divide-ink-200 lg:grid-cols-4 lg:divide-x">
            {settings.features.map((f, i) => (
              <div key={i} data-edit={`features.${i}`} className="flex items-center gap-4 px-2 py-6 lg:justify-center lg:px-6">
                <svg className="h-8 w-8 shrink-0 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={USP_ICONS[i % USP_ICONS.length]} />
                </svg>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em]" data-edit={`features.${i}.title`}>{f.title}</p>
                  <p className="mt-0.5 hidden text-xs text-ink-500 sm:block" data-edit={`features.${i}.text`}>{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Category tiles */}
      {categories?.length > 0 && (
        <section className="container-x py-16">
          <SectionHead eyebrow="Find your ride" title="Shop by category" link="/shop" linkText="Shop all" />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {categories.map((c) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className="group relative block overflow-hidden rounded-md bg-ink-100">
                <Img src={c.image} alt={c.name} className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white sm:p-6">
                  <div>
                    <p className="heading text-2xl sm:text-4xl">{c.name}</p>
                    <p className="mt-1 text-xs text-white/70">{c.productCount} products</p>
                  </div>
                  <span className="btn-light btn-sm hidden sm:inline-flex">Shop now</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* First product row, then banners, then the remaining rows (Wolfi's-style rhythm) */}
      {rows.slice(0, 1).map((r, i) => <ProductRow key={`r${i}`} row={r} edit={`home.rows.${i}`} />)}

      {(settings.banners || []).map((b, i) => (
        <section key={i} data-edit={`banners.${i}`} className="relative my-6 overflow-hidden bg-ink-950 text-white">
          {b.image && <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-75" />}
          <div className={`absolute inset-0 ${i % 2 ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-black/80 via-black/40 to-transparent`} />
          <div className={`container-x relative flex min-h-[420px] items-center py-16 sm:min-h-[480px] ${i % 2 ? 'justify-end text-right' : ''}`}>
            <div className="max-w-lg">
              <h2 className="heading text-5xl sm:text-6xl" data-edit={`banners.${i}.title`}>{b.title}</h2>
              {b.text && <p className="mt-4 text-white/85 sm:text-lg" data-edit={`banners.${i}.text`}>{b.text}</p>}
              {b.link && (
                <SmartLink to={b.link} className="btn-light mt-7" edit={`banners.${i}.ctaText`}>
                  {b.ctaText || 'Shop now'}
                </SmartLink>
              )}
            </div>
          </div>
        </section>
      ))}

      {rows.slice(1).map((r, i) => <ProductRow key={`r${i + 1}`} row={r} edit={`home.rows.${i + 1}`} />)}

      <FeaturedReviews />

      {/* Services block */}
      {services?.title && (
        <section className="container-x py-14">
          <div className="grid overflow-hidden rounded-md bg-ink-950 text-white lg:grid-cols-2">
            <Img src={services.image} alt="" data-edit="home.services.image" className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto" />
            <div className="flex flex-col justify-center p-8 sm:p-14">
              {services.eyebrow && <p className="eyebrow text-brand-400" data-edit="home.services.eyebrow">{services.eyebrow}</p>}
              <h2 className="heading mt-3 text-4xl sm:text-6xl" data-edit="home.services.title">{services.title}</h2>
              {services.text && <p className="mt-5 max-w-md text-white/75" data-edit="home.services.text">{services.text}</p>}
              {services.ctaLink && (
                <SmartLink to={services.ctaLink} className="btn-accent mt-8 w-fit" edit="home.services.ctaText">
                  {services.ctaText || 'Learn more'}
                </SmartLink>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/** Reviews the admin pinned. Hidden when none are pinned. */
function FeaturedReviews() {
  const { data } = useFetch('/api/reviews/featured');
  if (!data?.length) return null;
  return (
    <section className="container-x py-14">
      <SectionHead eyebrow="Verified purchases" title="What riders say" link="/reviews" linkText="All reviews" />
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:gap-6">
        {data.map((r) => (
          <figure key={r.id} className="card flex w-[85%] shrink-0 snap-start flex-col p-6 sm:w-[45%] lg:w-[31.5%]">
            <Stars value={r.rating} size="h-5 w-5" />
            {r.title && <p className="mt-3 font-bold">{r.title}</p>}
            <blockquote className="mt-2 line-clamp-5 flex-1 leading-relaxed text-ink-700">“{r.body}”</blockquote>
            <figcaption className="mt-5 flex items-center gap-3 border-t border-ink-200 pt-4">
              <Img src={r.productImage} alt="" className="h-11 w-11 rounded object-cover" />
              <span className="text-sm">
                <b className="block">{r.name}</b>
                <Link to={`/product/${r.productSlug}`} className="text-ink-500 hover:text-ink-900 hover:underline">{r.productName}</Link>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
