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
