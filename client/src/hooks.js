import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Fetches a URL (re-fetches when it changes). Pass null to skip. */
export function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: Boolean(url), error: null });
  const latest = useRef(url);

  const load = useCallback(async () => {
    if (!url) return;
    latest.current = url;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(url);
      if (latest.current === url) setState({ data, loading: false, error: null });
    } catch (error) {
      if (latest.current === url) setState({ data: null, loading: false, error });
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load, setData: (data) => setState((s) => ({ ...s, data })) };
}

export function useDocumentTitle(title, storeName) {
  useEffect(() => {
    if (!storeName) return;
    document.title = title ? `${title} | ${storeName}` : storeName;
  }, [title, storeName]);
}

/**
 * Sets SEO meta tags (description, Open Graph, Twitter) and optional JSON-LD
 * for the current page. Tags are removed again when the page unmounts.
 */
export function useMeta({ title, description, image, type = 'website', jsonLd } = {}) {
  const key = JSON.stringify({ title, description, image, type, jsonLd });
  useEffect(() => {
    const created = [];
    const set = (attr, name, content) => {
      if (!content) return;
      let el = document.head.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
        created.push(el);
      }
      el.setAttribute('content', content);
    };
    const abs = (u) => (u && u.startsWith('/') ? window.location.origin + u : u);
    set('name', 'description', description);
    set('property', 'og:title', title);
    set('property', 'og:description', description);
    set('property', 'og:type', type);
    set('property', 'og:url', window.location.href);
    set('property', 'og:image', abs(image));
    set('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    let script = null;
    if (jsonLd) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
    return () => {
      created.forEach((el) => el.remove());
      script?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
