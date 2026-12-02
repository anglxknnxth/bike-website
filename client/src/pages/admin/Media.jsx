import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api, formatDate, uploadImages } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { ErrorBox, Img, Spinner } from '../../components/ui';

const kb = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

function FolderSection({ group, onChanged }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);

  const upload = async (files) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const res = await uploadImages(files, group.folder);
      toast.success(`${res.length} uploaded to /${group.folder}`);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      inputRef.current.value = '';
    }
  };

  const remove = async (file) => {
    if (!confirm(`Delete ${file.name}?`)) return;
    try {
      await api.del(`/api/media?url=${encodeURIComponent(file.url)}`);
      toast.success('Deleted');
      onChanged();
    } catch (err) {
      if (err.status === 409 && confirm(`${err.message}\n\nDelete anyway? Pages using it will show a blank image.`)) {
        await api.del(`/api/media?url=${encodeURIComponent(file.url)}&force=1`).catch((e) => toast.error(e.message));
        onChanged();
      } else if (err.status !== 409) toast.error(err.message);
    }
  };

  const unused = group.files.filter((f) => !f.usedBy.length);

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
        <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-3 text-left">
          <span className="text-xl">{open ? '📂' : '📁'}</span>
          <span>
            <span className="block font-bold">{group.label}</span>
            <span className="block font-mono text-xs text-ink-400">server/uploads/{group.folder}/ · {group.files.length} files{unused.length ? ` · ${unused.length} unused` : ''}</span>
          </span>
        </button>
        <button className="btn-outline btn-sm" onClick={() => inputRef.current.click()} disabled={busy}>
          {busy ? 'Uploading...' : '+ Upload here'}
        </button>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload([...e.target.files])} />
      </div>
      {open && (
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 lg:grid-cols-5">
          {group.files.map((f) => (
            <div key={f.url} className="group">
              <a href={f.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-ink-50">
                <Img src={f.url} alt={f.name} className="aspect-square w-full object-cover" />
              </a>
              <p className="mt-1.5 truncate text-xs font-medium" title={f.name}>{f.name}</p>
              <p className="truncate text-[11px] text-ink-400" title={f.usedBy.join(', ')}>
                {f.usedBy.length ? `Used by: ${f.usedBy.join(', ')}` : 'Not used'} · {kb(f.size)}
              </p>
              <p className="text-[11px] text-ink-400">{formatDate(f.modified, false)}</p>
              <div className="mt-1 flex gap-2 text-xs">
                <button className="font-semibold text-ink-500 hover:text-ink-900" onClick={() => navigator.clipboard.writeText(f.url).then(() => toast.success('Link copied'))}>
                  Copy link
                </button>
                <button className="font-semibold text-red-500 hover:text-red-700" onClick={() => remove(f)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!group.files.length && <p className="col-span-full text-sm text-ink-400">Empty folder.</p>}
        </div>
      )}
    </section>
  );
}

export default function Media() {
  const { data, loading, error, reload } = useFetch('/api/media');
  return (
    <>
      <PageHeader title="Media library" subtitle="All images, organized in one subfolder per category (plus /site for logo, hero and banners)" />
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          {data.map((g) => (
            <FolderSection key={g.folder} group={g} onChanged={reload} />
          ))}
        </div>
      )}
    </>
  );
}
