import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, formatPrice } from '../api';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);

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
    const currency = settings?.currency || 'PHP';
    return {
      settings: settings || {},
      loaded: Boolean(settings),
      error,
      reload,
      price: (n) => formatPrice(n, currency),
      // Shipping depends on the address, so the cart only knows the free-shipping rule.
      freeShipping: settings?.shippingRates?.freeShipping || { threshold: 0, maxSubsidy: 0 },
    };
  }, [settings, error]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
