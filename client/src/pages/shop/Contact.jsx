import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle } from '../../hooks';

export default function Contact() {
  const { settings } = useSettings();
  const c = settings.contact || {};
  useDocumentTitle('Contact', settings.storeName);
  const mapOk = /^https:\/\/(www\.)?google\.com\/maps\/embed/.test(c.mapEmbed || '');
  const cards = [
    { icon: '📍', title: 'Visit', value: c.address, edit: 'contact.address' },
    { icon: '🕘', title: 'Store hours', value: c.hours, edit: 'contact.hours' },
    { icon: '📞', title: 'Call or text', value: c.phone, href: c.phone && `tel:${c.phone}`, edit: 'contact.phone' },
    { icon: '✉️', title: 'Email', value: c.email, href: c.email && `mailto:${c.email}`, edit: 'contact.email' },
  ].filter((x) => x.value);

  return (
    <div className="container-x py-14">
      <h1 className="heading text-5xl sm:text-6xl">Get in touch</h1>
      <p className="mt-3 max-w-xl text-lg text-ink-500">Questions about sizing, parts or your order? Message us or drop by the shop for a test ride.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((x) => (
          <div key={x.title} className="card p-6" data-edit={x.edit}>
            <div className="text-2xl">{x.icon}</div>
            <p className="mt-3 text-sm font-semibold text-ink-500">{x.title}</p>
            {x.href ? (
              <a href={x.href} className="mt-1 block font-semibold hover:text-brand-600">{x.value}</a>
            ) : (
              <p className="mt-1 font-semibold">{x.value}</p>
            )}
          </div>
        ))}
      </div>
      {mapOk && <iframe data-edit="contact.mapEmbed" title="Map" src={c.mapEmbed} className="mt-10 h-96 w-full rounded-3xl border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
    </div>
  );
}
