import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, formatPrice } from '../api';
import { usePreviewDraft } from '../components/previewBridge';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);
  // In the admin live preview, unsaved settings from the editor replace the saved ones.
  const draft = usePreviewDraft('settings');

  const reload = () =>
    api
      .get('/api/settings')
      .then((s) => {
        setSettings(s);
        setError(null);
      })
      .catch(setError);

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (!settings?.seo?.description) return;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content = settings.seo.description;
  }, [settings]);

  const value = useMemo(() => {
    const active = draft || settings;
    const currency = active?.currency || 'PHP';
    return {
      settings: active || {},
      loaded: Boolean(settings),
      preview: Boolean(draft),
      error,
      reload,
      price: (n) => formatPrice(n, currency),
      // Shipping depends on the address, so the cart only knows the free-shipping rule.
      freeShipping: active?.shippingRates?.freeShipping || { threshold: 0, maxSubsidy: 0 },
    };
  }, [settings, draft, error]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
