import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { uploadImages } from '../../api';
import { useFetch } from '../../hooks';
import { Img, Modal, Spinner } from '../ui';

/** Lets the admin pick an existing image from the media library. */
function MediaPicker({ open, onClose, onPick, folder, multiple }) {
  const { data, loading } = useFetch(open ? '/api/media' : null);
  const [selected, setSelected] = useState([]);
  const folders = (data || []).filter((f) => f.files.length).sort((a, b) => (a.folder === folder ? -1 : b.folder === folder ? 1 : 0));

  const toggle = (url) => {
    if (!multiple) return setSelected([url]);
    setSelected((s) => (s.includes(url) ? s.filter((u) => u !== url) : [...s, url]));
  };

  return (
    <Modal open={open} onClose={onClose} title="Choose from media library" wide>
      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          {folders.map((f) => (
            <div key={f.folder}>
              <p className="mb-2 text-sm font-semibold">
                {f.label} <span className="font-normal text-ink-400">/uploads/{f.folder}</span>
              </p>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {f.files.map((file) => (
                  <button
                    type="button"
                    key={file.url}
                    onClick={() => toggle(file.url)}
                    className={`overflow-hidden rounded-xl border-2 ${selected.includes(file.url) ? 'border-brand-500 ring-4 ring-brand-100' : 'border-transparent'}`}
                  >
                    <Img src={file.url} alt={file.name} className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!folders.length && <p className="text-sm text-ink-500">No images uploaded yet.</p>}
        </div>
      )}
      <div className="sticky bottom-0 mt-6 flex justify-end gap-2 bg-white pt-4">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="btn-primary"
          disabled={!selected.length}
          onClick={() => {
            onPick(selected);
            setSelected([]);
            onClose();
          }}
        >
          Use {selected.length > 1 ? `${selected.length} images` : 'image'}
        </button>
      </div>
    </Modal>
  );
}

/**
 * Multi image uploader. Files are saved into server/uploads/<folder>/.
 * value: array of URLs (or a single URL string when multiple=false).
 */
export default function ImageUploader({ folder, value, onChange, multiple = true, max = 12, disabledText }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [picker, setPicker] = useState(false);
  const list = multiple ? value || [] : value ? [value] : [];

  const emit = (urls) => onChange(multiple ? urls.slice(0, max) : urls[urls.length - 1] || '');

  const handleFiles = async (files) => {
    const arr = [...files].filter((f) => f.type.startsWith('image/'));
    if (!arr.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadImages(multiple ? arr.slice(0, max - list.length) : arr.slice(0, 1), folder);
      emit([...(multiple ? list : []), ...uploaded.map((u) => u.url)]);
      toast.success(`${uploaded.length} image${uploaded.length > 1 ? 's' : ''} uploaded to /${folder}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const move = (i, dir) => {
    const next = [...list];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    emit(next);
  };

  if (!folder) {
    return <div className="rounded-2xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-500">{disabledText || 'Choose a folder first.'}</div>;
  }

  return (
    <div>
      {list.length > 0 && (
        <div className={`mb-3 grid gap-3 ${multiple ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:max-w-xs'}`}>
          {list.map((url, i) => (
            <div key={url} className="group relative overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
              <Img src={url} alt="" className="aspect-[4/3] w-full object-cover" />
              {multiple && i === 0 && <span className="badge absolute left-2 top-2 bg-ink-900 text-white">Main</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-ink-950/80 p-2 opacity-0 transition group-hover:opacity-100">
                {multiple ? (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-md bg-white/90 px-2 text-xs disabled:opacity-40" title="Move left">←</button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} className="rounded-md bg-white/90 px-2 text-xs disabled:opacity-40" title="Move right">→</button>
                  </div>
                ) : (
                  <span />
                )}
                <button type="button" onClick={() => emit(list.filter((u) => u !== url))} className="rounded-md bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(multiple ? list.length < max : true) && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${dragging ? 'border-brand-500 bg-brand-50' : 'border-ink-200'}`}
        >
          {uploading ? (
            <Spinner className="py-2" />
          ) : (
            <>
              <p className="text-sm text-ink-600">
                Drag and drop {multiple ? 'images' : 'an image'} here, or{' '}
                <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => inputRef.current?.click()}>
                  browse
                </button>{' '}
                or{' '}
                <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setPicker(true)}>
                  pick from library
                </button>
              </p>
              <p className="mt-1 text-xs text-ink-400">JPG, PNG, WEBP up to 8 MB. Saved to /uploads/{folder}/</p>
            </>
          )}
          <input ref={inputRef} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => handleFiles(e.target.files)} />
        </div>
      )}
      <MediaPicker open={picker} onClose={() => setPicker(false)} folder={folder} multiple={multiple} onPick={(urls) => emit([...(multiple ? list : []), ...urls.filter((u) => !list.includes(u))])} />
    </div>
  );
}
