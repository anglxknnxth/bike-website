import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { PageHeader } from '../../components/admin/AdminLayout';
import ImageUploader from '../../components/admin/ImageUploader';
import { Field, Spinner } from '../../components/ui';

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
function ListEditor({ items = [], onChange, fields, newItem, label, max = 8 }) {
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
        <div key={i} className="rounded-2xl border border-ink-100 bg-ink-50/50 p-4">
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
                <div key={f.key} className="sm:col-span-2">
                  <span className="label">{f.label}</span>
                  <ImageUploader multiple={false} folder={SITE} value={item[f.key] || ''} onChange={(v) => update(i, f.key, v)} />
                </div>
              ) : (
                <Field key={f.key} label={f.label} hint={f.hint} className={f.wide ? 'sm:col-span-2' : ''}>
                  {f.type === 'textarea' ? (
                    <textarea className="input min-h-20" value={item[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
                  ) : (
                    <input className="input" value={item[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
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
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    api.get('/api/settings').then(setS).catch((e) => toast.error(e.message));
  }, []);

  if (!s) return <Spinner />;

  const set = (path, value) => {
    setS((prev) => setPath(prev, path, value));
    setDirty(true);
  };
  const text = (path, props = {}) => <input className="input" value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value)} {...props} />;
  const area = (path, rows = 4) => <textarea className="input" rows={rows} value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value)} />;
  const number = (path) => <input className="input" type="number" min="0" value={getPath(s, path) ?? ''} onChange={(e) => set(path, e.target.value === '' ? '' : Number(e.target.value))} />;
  const image = (path) => <ImageUploader multiple={false} folder={SITE} value={getPath(s, path) || ''} onChange={(v) => set(path, v)} />;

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

      <div className="space-y-6">
        {tab === 'general' && (
          <>
            <Section title="Store identity">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Store name">{text('storeName')}</Field>
                <Field label="Tagline">{text('tagline')}</Field>
              </div>
              <Field label="Announcement bar" hint="Thin bar at the very top of every page. Leave empty to hide.">{text('announcement')}</Field>
              <Field label="Footer text">{area('footerText', 2)}</Field>
              <div>
                <span className="label">Logo</span>
                <p className="mb-2 text-xs text-ink-400">Optional. Without a logo, the store name is shown. A wide PNG with transparent background works best.</p>
                {image('logo')}
              </div>
            </Section>
          </>
        )}

        {tab === 'home' && (
          <>
            <Section title="Hero" description="The big banner at the top of the home page.">
              <Field label="Small label above the title">{text('hero.eyebrow')}</Field>
              <Field label="Title">{text('hero.title')}</Field>
              <Field label="Subtitle">{area('hero.subtitle', 3)}</Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Main button text">{text('hero.ctaText')}</Field>
                <Field label="Main button link" hint="e.g. /shop or /shop?category=road-bikes">{text('hero.ctaLink')}</Field>
                <Field label="Second button text" hint="Leave empty to hide">{text('hero.secondaryText')}</Field>
                <Field label="Second button link">{text('hero.secondaryLink')}</Field>
              </div>
              <div>
                <span className="label">Background image</span>
                {image('hero.image')}
              </div>
            </Section>
            <Section title="Selling points" description="Short highlights under the hero.">
              <ListEditor
                label="Point"
                max={6}
                items={s.features || []}
                onChange={(v) => set('features', v)}
                newItem={{ title: '', text: '' }}
                fields={[
                  { key: 'title', label: 'Title' },
                  { key: 'text', label: 'Text' },
                ]}
              />
            </Section>
            <Section title="Promo banners" description="Large image cards shown below the featured products.">
              <ListEditor
                label="Banner"
                max={4}
                items={s.banners || []}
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
          <Section title="Shipping and currency" description="Shipping is added at checkout.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Shipping fee (₱)">{number('shipping.fee')}</Field>
              <Field label="Free shipping when subtotal reaches (₱)" hint="0 means no free shipping">{number('shipping.freeThreshold')}</Field>
              <Field label="Currency code" hint="Used for prices and Stripe, e.g. PHP">{text('currency', { maxLength: 3 })}</Field>
            </div>
          </Section>
        )}

        {tab === 'seo' && (
          <Section title="Search engines" description="How the home page appears in Google and when shared.">
            <Field label="Page title">{text('seo.title')}</Field>
            <Field label="Meta description">{area('seo.description', 3)}</Field>
          </Section>
        )}
      </div>
    </>
  );
}
