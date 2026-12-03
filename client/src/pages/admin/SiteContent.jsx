import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { PageHeader } from '../../components/admin/adminLayout';
import SitePreview from '../../components/admin/sitePreview';

// Which storefront page best shows each tab.
const PREVIEW_FOR_TAB = { general: '/', home: '/', about: '/about', contact: '/contact', shipping: '/shop', seo: '/' };
// Fields that only appear on one page switch the preview to it; header/footer fields show everywhere.
const pageForField = (f) =>
  !f ? null : /^about\./.test(f) ? '/about' : /^contact\.(mapEmbed|email|phone|address|hours)/.test(f) ? null : /^(home\.(slides|rows|services)|features|banners)/.test(f) ? '/' : null;
const PREVIEW_PATHS = [['/', 'Home'], ['/shop', 'Shop'], ['/about', 'About'], ['/contact', 'Contact'], ['/reviews', 'Reviews'], ['/page/faq', 'FAQ page']];
import ImageUploader from '../../components/admin/imageUploader';
import { Field, Spinner } from '../../components/ui';
import { useFetch } from '../../hooks';

const SITE = 'site';
const TABS = [
  ['general', 'General'],
  ['home', 'Home page'],
  ['about', 'About page'],
  ['contact', 'Contact and social'],
  ['shipping', 'Shipping'],
  ['seo', 'SEO'],
];

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  const next = structuredClone(obj);
  let cur = next;
  for (const k of keys.slice(0, -1)) {
    if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
    cur = cur[k];
  }
  cur[keys.at(-1)] = value;
  return next;
}

function Section({ title, description, children }) {
  return (
    <section className="card p-6">
      <h2 className="font-bold">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

/** Editable list of objects (features, banners). */
function ListEditor({ items = [], onChange, fields, newItem, label, max = 8, path = '' }) {
  const update = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const move = (i, d) => {
    const next = [...items];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-4">
      {items.map((item, i) => (
        <div key={i} className="rounded-2xl border border-ink-100 bg-ink-50/50 p-4" data-field={`${path}.${i}`}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">{label} {i + 1}</span>
            <div className="flex gap-1">
              <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, 1)} disabled={i === items.length - 1}>↓</button>
              <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove</button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) =>
              f.type === 'image' ? (
                <div key={f.key} className="sm:col-span-2" data-field={`${path}.${i}.${f.key}`}>
                  <span className="label">{f.label}</span>
                  <ImageUploader multiple={false} folder={SITE} value={item[f.key] || ''} onChange={(v) => update(i, f.key, v)} />
                </div>
              ) : (
                <Field key={f.key} label={f.label} hint={f.hint} className={f.wide ? 'sm:col-span-2' : ''}>
                  {f.type === 'select' ? (
                    <select className="input" data-field={`${path}.${i}.${f.key}`} value={item[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)}>
                      {f.options.map(([value, text]) => (
                        <option key={value} value={value}>{text}</option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea className="input min-h-20" data-field={`${path}.${i}.${f.key}`} value={item[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
                  ) : (
                    <input className="input" data-field={`${path}.${i}.${f.key}`} value={item[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
                  )}
                </Field>
              ),
            )}
          </div>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="btn-outline btn-sm" onClick={() => onChange([...items, { ...newItem }])}>
          + Add {label.toLowerCase()}
        </button>
      )}
    </div>
  );
}

export default function SiteContent() {
  const { settings: live, reload } = useSettings();
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('general');
  const [showPreview, setShowPreview] = useState(() => localStorage.getItem('admin_show_preview') !== '0');
  const [previewPath, setPreviewPath] = useState('/');
  const [focusField, setFocusField] = useState(null);
  const onFocusField = (e) => {
    const field = e.target.closest?.('[data-field]')?.dataset.field || null;
    setFocusField(field);
    const page = pageForField(field);
    if (page && page !== previewPath) setPreviewPath(page);
  };
  useEffect(() => {
    setPreviewPath(PREVIEW_FOR_TAB[tab] || '/');
  }, [tab]);
  useEffect(() => {
    localStorage.setItem('admin_show_preview', showPreview ? '1' : '0');
  }, [showPreview]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { data: categories } = useFetch('/api/categories');
  const rowSources = [
    ['featured', 'Featured products'],
    ['new', 'Newest products'],
    ['sale', 'Products on sale'],
    ...(categories || []).map((c) => [c.slug, `Category: ${c.name}`]),
  ];

  useEffect(() => {
    api.get('/api/settings').then(setS).catch((e) => toast.error(e.message));
  }, []);

  if (!s) return <Spinner />;

  const set = (path, value) => {
    setS((prev) => setPath(prev, path, value));
    setDirty(true);
  };
  const text = (path, props = {}) => <input className="input" data-field={path} value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value)} {...props} />;
  const area = (path, rows = 4) => <textarea className="input" data-field={path} rows={rows} value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value)} />;
  const number = (path) => <input className="input" data-field={path} type="number" min="0" value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value === '' ? '' : Number(e.target.value))} />;
  const image = (path) => (
    <div data-field={path}>
      <ImageUploader multiple={false} folder={SITE} value={getPath(s, path) || ''} onChange={(v) => set(path, v)} />
    </div>
  );

  const save = async () => {
    setSaving(true);
    try {
      setS(await api.put('/api/settings', s));
      setDirty(false);
      await reload();
      toast.success('Site content saved. Changes are live.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Site content"
        subtitle="Edit the text and images shown on the storefront"
        actions={
          <>
            <button className={`${showPreview ? 'btn-primary' : 'btn-outline'} btn-sm`} onClick={() => setShowPreview((v) => !v)} aria-pressed={showPreview}>
              {showPreview ? 'Hide preview' : 'Show preview'}
            </button>
            {dirty && (
              <button className="btn-ghost" onClick={() => { setS(live); setDirty(false); }}>
                Discard changes
              </button>
            )}
            <button className="btn-primary" onClick={save} disabled={saving || !dirty}>
              {saving ? 'Saving...' : dirty ? 'Save changes' : 'Saved'}
            </button>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === key ? 'bg-ink-900 text-white' : 'bg-white text-ink-600 hover:bg-ink-100'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className={showPreview ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}>
      <div className="space-y-6" onFocusCapture={onFocusField} onClickCapture={onFocusField}>
        {tab === 'general' && (
          <>
            <Section title="Store identity">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Store name">{text('storeName')}</Field>
                <Field label="Tagline">{text('tagline')}</Field>
              </div>
              <Field label="Announcement bar" hint="Black bar at the top of every page. One message per line; they rotate. Leave empty to hide.">
                <textarea
                  className="input"
                  data-field="announcements"
                  rows={3}
                  value={(s.announcements || []).join('\n')}
                  onChange={(e) => set('announcements', e.target.value.split('\n'))}
                  onBlur={() => set('announcements', (s.announcements || []).map((m) => m.trim()).filter(Boolean))}
                />
              </Field>
              <Field label="Footer text">{area('footerText', 2)}</Field>
              <div>
                <span className="label">Logo</span>
                <p className="mb-2 text-xs text-ink-400">Optional. Without a logo, the store name is shown. A wide PNG with transparent background works best.</p>
                {image('logo')}
              </div>
            </Section>
            <Section title="Business details" description="Printed on invoices.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Registered business name">{text('business.legalName')}</Field>
                <Field label="TIN" hint="BIR Taxpayer Identification Number">{text('business.tin')}</Field>
              </div>
              <Field label="Invoice footer note" hint="e.g. return policy summary or thank-you message">{area('business.invoiceNote', 3)}</Field>
            </Section>
          </>
        )}

        {tab === 'home' && (
          <>
            <Section title="Hero slideshow" description="Full-width slides at the top of the home page. They change every 6 seconds. Wide landscape photos work best (at least 1600px wide).">
              <ListEditor
                label="Slide"
                max={6}
                items={s.home?.slides || []}
                path="home.slides"
                onChange={(v) => set('home.slides', v)}
                newItem={{ eyebrow: '', title: '', subtitle: '', ctaText: 'Shop now', ctaLink: '/shop', image: '' }}
                fields={[
                  { key: 'eyebrow', label: 'Small label' },
                  { key: 'title', label: 'Title' },
                  { key: 'subtitle', label: 'Subtitle', type: 'textarea', wide: true },
                  { key: 'ctaText', label: 'Button text' },
                  { key: 'ctaLink', label: 'Button link', hint: 'e.g. /shop?category=road-bikes' },
                  { key: 'image', label: 'Image', type: 'image' },
                ]}
              />
            </Section>
            <Section title="Product rows" description="Scrolling rows of products. The first row shows above the promo banners, the rest below them.">
              <ListEditor
                label="Row"
                max={6}
                items={s.home?.rows || []}
                path="home.rows"
                onChange={(v) => set('home.rows', v)}
                newItem={{ title: '', subtitle: '', source: 'featured', ctaText: 'Explore range' }}
                fields={[
                  { key: 'title', label: 'Title' },
                  { key: 'subtitle', label: 'Small label' },
                  { key: 'source', label: 'Products to show', type: 'select', options: rowSources },
                  { key: 'ctaText', label: 'Link text' },
                ]}
              />
            </Section>
            <Section title="Selling points" description="Short highlights under the hero.">
              <ListEditor
                label="Point"
                max={6}
                items={s.features || []}
                path="features"
                onChange={(v) => set('features', v)}
                newItem={{ title: '', text: '' }}
                fields={[
                  { key: 'title', label: 'Title' },
                  { key: 'text', label: 'Text' },
                ]}
              />
            </Section>
            <Section title="Promo banners" description="Full-width image banners between the product rows.">
              <ListEditor
                label="Banner"
                max={4}
                items={s.banners || []}
                path="banners"
                onChange={(v) => set('banners', v)}
                newItem={{ title: '', text: '', ctaText: 'Shop now', link: '/shop', image: '' }}
                fields={[
                  { key: 'title', label: 'Title' },
                  { key: 'ctaText', label: 'Button text' },
                  { key: 'text', label: 'Text', wide: true },
                  { key: 'link', label: 'Button link', wide: true },
                  { key: 'image', label: 'Image', type: 'image' },
                ]}
              />
            </Section>
            <Section title="Services block" description="Image and text block near the bottom of the home page. Leave the title empty to hide it.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Small label">{text('home.services.eyebrow')}</Field>
                <Field label="Title">{text('home.services.title')}</Field>
                <Field label="Text" className="sm:col-span-2">{area('home.services.text', 3)}</Field>
                <Field label="Button text">{text('home.services.ctaText')}</Field>
                <Field label="Button link">{text('home.services.ctaLink')}</Field>
              </div>
              <div>
                <span className="label">Image</span>
                {image('home.services.image')}
              </div>
            </Section>
            <Section title="Newsletter" description="Sign-up strip at the top of the footer. Subscribers appear in Admin > Customers.">
              <Field label="Title">{text('home.newsletter.title')}</Field>
              <Field label="Text">{area('home.newsletter.text', 2)}</Field>
            </Section>
          </>
        )}

        {tab === 'about' && (
          <Section title="About page">
            <Field label="Title">{text('about.title')}</Field>
            <Field label="Story" hint="Leave an empty line between paragraphs">{area('about.body', 10)}</Field>
            <div>
              <span className="label">Image</span>
              {image('about.image')}
            </div>
          </Section>
        )}

        {tab === 'contact' && (
          <>
            <Section title="Contact details" description="Shown on the Contact page and in the footer.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email">{text('contact.email', { type: 'email' })}</Field>
                <Field label="Phone">{text('contact.phone')}</Field>
              </div>
              <Field label="Address">{text('contact.address')}</Field>
              <Field label="Store hours">{text('contact.hours')}</Field>
              <Field label="Google Maps embed URL" hint="Google Maps > Share > Embed a map > copy only the src link (starts with https://www.google.com/maps/embed)">
                {text('contact.mapEmbed')}
              </Field>
            </Section>
            <Section title="Social links" description="Leave empty to hide.">
              <Field label="Facebook">{text('social.facebook')}</Field>
              <Field label="Instagram">{text('social.instagram')}</Field>
              <Field label="TikTok">{text('social.tiktok')}</Field>
            </Section>
          </>
        )}

        {tab === 'shipping' && (
          <>
          <Section title="Currency" description="Shipping fees, zones, free shipping and store pickup are set in Sales > Shipping rates.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Currency code" hint="Used for prices and Stripe, e.g. PHP">{text('currency', { maxLength: 3 })}</Field>
            </div>
          </Section>
          <Section title="Couriers" description="Shown when you ship an order. The tracking link appears on the customer order page. Put {tracking} in the link where the tracking number goes; without it, the link just opens the courier tracking page.">
            <ListEditor
              label="Courier"
              max={20}
              items={s.couriers || []}
              path="couriers"
              onChange={(v) => set('couriers', v)}
              newItem={{ name: '', trackingUrl: '' }}
              fields={[
                { key: 'name', label: 'Name' },
                { key: 'trackingUrl', label: 'Tracking link', hint: 'e.g. https://example.com/track?no={tracking}' },
                { key: 'inHouse', label: 'Type', type: 'select', options: [['', 'Third-party courier'], ['yes', 'Our own riders (see Deliveries)']] },
              ]}
            />
          </Section>
          </>
        )}

        {tab === 'seo' && (
          <Section title="Search engines" description="How the home page appears in Google and when shared.">
            <Field label="Page title">{text('seo.title')}</Field>
            <Field label="Meta description">{area('seo.description', 3)}</Field>
          </Section>
        )}
      </div>
      {showPreview && (
        <div className="xl:sticky xl:top-20">
          <SitePreview kind="settings" draft={s} path={previewPath} paths={PREVIEW_PATHS} onPathChange={setPreviewPath} height={760} highlight={focusField} />
        </div>
      )}
      </div>
    </>
  );
}
