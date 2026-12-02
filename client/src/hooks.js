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
