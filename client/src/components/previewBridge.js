// Live preview bridge between the admin editors and the storefront.
//
// The admin shows the real storefront in an <iframe>. When the storefront runs
// inside that frame, it asks the parent for draft content ("preview:ready") and
// renders whatever draft it receives instead of the saved data. Nothing is saved.
// Messages are only accepted from the parent window on the same origin, so no
// other website can push content into the store.
import { useEffect, useState } from 'react';

export const inPreviewFrame = () => {
  try {
    return window.self !== window.top && window.parent.location.origin === window.location.origin;
  } catch {
    return false; // framed by another origin: never preview
  }
};

/** Storefront side: returns the latest draft of `kind` sent by the admin, or null. */
export function usePreviewDraft(kind) {
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (!inPreviewFrame()) return undefined;
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.type === `preview:${kind}`) setDraft(e.data.data ?? null);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'preview:ready', kind }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [kind]);
  return draft;
}

// ---------- field highlighting ----------
// Storefront elements carry data-edit="settings.path" (e.g. "home.slides.1.title").
// When the admin focuses a field, the matching element is outlined and scrolled into view.

const pretty = (path) =>
  path
    .split('.')
    .map((p, i, all) => (/^\d+$/.test(p) ? `#${Number(p) + 1}` : i === 0 && all.length > 1 && p === 'home' ? '' : p.replace(/([A-Z])/g, ' $1').toLowerCase()))
    .filter(Boolean)
    .join(' › ');

/** Elements for a path; falls back to the closest parent path that exists and is visible. */
function findTargets(path) {
  const parts = path.split('.');
  while (parts.length) {
    const key = parts.join('.');
    const els = [...document.querySelectorAll(`[data-edit="${CSS.escape(key)}"]`)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (els.length) return { els, exact: key === path };
    parts.pop();
  }
  return { els: [], exact: false };
}

/** Storefront side: mount once (in the layout). Draws the highlight for the field the admin is editing. */
export function usePreviewHighlight() {
  useEffect(() => {
    if (!inPreviewFrame()) return undefined;
    let path = null;
    let raf = 0;
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '2147483647' });
    document.body.appendChild(layer);

    const draw = () => {
      layer.innerHTML = '';
      if (path) {
        const { els, exact } = findTargets(path);
        els.slice(0, 3).forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const box = document.createElement('div');
          Object.assign(box.style, {
            position: 'fixed', left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px`,
            outline: `3px ${exact ? 'solid' : 'dashed'} #007bff`, borderRadius: '4px', background: 'rgba(0,123,255,.08)', boxShadow: '0 0 0 9999px rgba(0,0,0,.08)',
          });
          if (i === 0) {
            const tag = document.createElement('div');
            tag.textContent = `✎ ${pretty(path)}`;
            Object.assign(tag.style, {
              position: 'absolute', left: '-3px', top: r.top > 30 ? '-26px' : `${r.height + 10}px`, background: '#007bff', color: '#fff',
              font: '600 12px/1 system-ui, sans-serif', padding: '6px 8px', borderRadius: '4px', whiteSpace: 'nowrap',
            });
            box.appendChild(tag);
          }
          layer.appendChild(box);
        });
      }
      raf = requestAnimationFrame(draw);
    };

    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.type !== 'preview:highlight') return;
      const next = e.data.path || null;
      if (next === path) return;
      path = next;
      if (path) {
        // Let sliders and other widgets reveal the item first, then scroll to it.
        window.dispatchEvent(new CustomEvent('preview:focus', { detail: path }));
        setTimeout(() => findTargets(path).els[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
      }
    };
    window.addEventListener('message', onMessage);
    raf = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('message', onMessage);
      cancelAnimationFrame(raf);
      layer.remove();
    };
  }, []);
}
