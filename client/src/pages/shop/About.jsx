import { Link } from 'react-router-dom';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle } from '../../hooks';
import { Paragraphs } from '../../components/ui';

export default function About() {
  const { settings } = useSettings();
  const about = settings.about || {};
  useDocumentTitle(about.title || 'About', settings.storeName);
  return (
    <div className="container-x py-14">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">{settings.storeName}</p>
          <h1 className="heading mt-2 text-5xl sm:text-6xl" data-edit="about.title">{about.title || 'About us'}</h1>
          <div data-edit="about.body"><Paragraphs text={about.body} className="mt-6 text-lg leading-relaxed text-ink-600" /></div>
          <div className="mt-8 flex gap-3">
            <Link to="/shop" className="btn-primary">Shop bikes</Link>
            <Link to="/contact" className="btn-outline">Visit the shop</Link>
          </div>
        </div>
        {about.image && <img src={about.image} alt="" data-edit="about.image" className="aspect-[4/3] w-full rounded-3xl object-cover" />}
      </div>
    </div>
  );
}
