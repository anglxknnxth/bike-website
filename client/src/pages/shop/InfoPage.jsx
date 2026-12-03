import { Link, useParams } from 'react-router-dom';
import { formatDate } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle, useFetch, useMeta } from '../../hooks';
import { EmptyState, Spinner } from '../../components/ui';
import RichText from '../../components/richText';
import { usePreviewDraft } from '../../components/previewBridge';

export default function InfoPage() {
  const { slug } = useParams();
  const { settings } = useSettings();
  const draft = usePreviewDraft('page');
  const { data: saved, loading: loadingSaved, error: savedError } = useFetch(slug === '__preview' ? null : `/api/pages/${slug}`);
  // In the admin live preview the unsaved page from the editor is shown.
  const page = draft || saved;
  const loading = !draft && loadingSaved;
  const error = draft ? null : slug === '__preview' ? null : savedError;
  const { data: pages } = useFetch('/api/pages');
  useDocumentTitle(page?.title, settings.storeName);
  useMeta({ title: page?.title, description: page?.body?.replace(/[#-]/g, '').slice(0, 155) });

  if (loading || (slug === '__preview' && !draft)) return <Spinner />;
  if (error || !page) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Page not found" text="It may have been moved or removed." action={<Link to="/" className="btn-primary">Go home</Link>} />
      </div>
    );
  }
  return (
    <div className="container-x grid gap-12 py-12 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em]">Help</p>
        <ul className="space-y-2 text-sm">
          {(pages || []).map((p) => (
            <li key={p.id}>
              <Link to={`/page/${p.slug}`} className={p.slug === slug ? 'font-bold text-ink-950 underline underline-offset-4' : 'text-ink-600 hover:text-ink-950'}>
                {p.title}
              </Link>
            </li>
          ))}
          <li><Link to="/reviews" className="text-ink-600 hover:text-ink-950">Customer reviews</Link></li>
          <li><Link to="/contact" className="text-ink-600 hover:text-ink-950">Contact us</Link></li>
        </ul>
      </aside>
      <article className="max-w-3xl">
        <h1 className="heading text-5xl sm:text-6xl" data-edit="page.title">{page.title}</h1>
        <p className="mt-3 text-sm text-ink-500">Last updated {formatDate(page.updatedAt, false)}</p>
        <div data-edit="page.body"><RichText text={page.body} className="mt-8 text-ink-700" /></div>
      </article>
    </div>
  );
}
