// Admin side of the live preview: the storefront in a scaled iframe, fed with draft content.
import { useEffect, useRef, useState } from 'react';
import { AdminIcon } from './adminLayout';

const DEVICES = [
  ['desktop', 'Desktop', 1366],
  ['tablet', 'Tablet', 820],
  ['mobile', 'Mobile', 390],
];

/**
 * path:   storefront path to show, e.g. "/" or "/about"
 * kind:   draft type the storefront listens for ("settings" or "page")
 * draft:  the unsaved content to show
 * paths:  optional [[path, label]] for the page picker
 */
export default function SitePreview({ path, kind, draft, paths, onPathChange, height = 720, highlight = null }) {
  const frame = useRef(null);
  const box = useRef(null);
  const [device, setDevice] = useState(() => localStorage.getItem('admin_preview_device') || 'desktop');
  const [boxWidth, setBoxWidth] = useState(0);
  const [nonce, setNonce] = useState(0);
  const width = DEVICES.find((d) => d[0] === device)?.[2] || 1366;
  const scale = boxWidth ? Math.min(1, boxWidth / width) : 1;

  useEffect(() => {
    localStorage.setItem('admin_preview_device', device);
  }, [device]);

  useEffect(() => {
    if (!box.current) return undefined;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // Send the draft whenever it changes, and again when the storefront (re)loads and asks for it.
  const post = (msg) => frame.current?.contentWindow?.postMessage(msg, window.location.origin);
  const send = () => {
    post({ type: `preview:${kind}`, data: draft });
    post({ type: 'preview:highlight', path: highlight });
  };
  // Outline the part of the page that belongs to the field being edited.
  useEffect(() => {
    post({ type: 'preview:highlight', path: highlight });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight]);
  useEffect(() => {
    const t = setTimeout(send, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, kind]);
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'preview:ready') send();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  });

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-200 px-3 py-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#28a745]" /> Live preview
        </span>
        {paths && (
          <select className="input w-auto py-1 text-sm" value={path} onChange={(e) => onPathChange?.(e.target.value)} aria-label="Page to preview">
            {paths.map(([p, label]) => <option key={p} value={p}>{label}</option>)}
          </select>
        )}
        <div className="ml-auto flex rounded border border-ink-300" role="group" aria-label="Device">
          {DEVICES.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setDevice(id)} className={`px-2.5 py-1 text-xs ${device === id ? 'bg-[#007bff] text-white' : 'hover:bg-ink-100'}`} aria-pressed={device === id}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn-outline btn-sm" onClick={() => setNonce((n) => n + 1)} title="Reload preview">↻</button>
        <a href={path} target="_blank" rel="noreferrer" className="btn-outline btn-sm inline-flex items-center gap-1" title="Open the saved page in a new tab">
          <AdminIcon name="store" className="h-4 w-4" />
        </a>
      </div>
      <div ref={box} className="relative overflow-hidden bg-ink-200" style={{ height }}>
        <div className="mx-auto origin-top-left" style={{ width, height: height / scale, transform: `scale(${scale})`, marginLeft: boxWidth > width ? (boxWidth - width) / 2 : 0 }}>
          <iframe key={`${path}-${nonce}`} ref={frame} src={path} title="Website preview" className="h-full w-full border-0 bg-white" />
        </div>
      </div>
      <p className="border-t border-ink-200 px-3 py-1.5 text-xs text-ink-500">Shows your unsaved changes. Customers only see them after you save.</p>
    </div>
  );
}
