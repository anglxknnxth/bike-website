import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getCustomerToken, setCustomerToken } from '../api';

// Shopper session. The token is kept in localStorage (valid 30 days), so the
// customer stays logged in across visits until they log out.
const CustomerContext = createContext(null);

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [checking, setChecking] = useState(Boolean(getCustomerToken()));

  useEffect(() => {
    if (!getCustomerToken()) return;
    api
      .get('/api/account/me')
      .then(setCustomer)
      .catch((err) => {
        if (err.status === 401) setCustomerToken(null);
      })
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setCustomerToken(null);
      setCustomer(null);
    };
    window.addEventListener('customer:expired', onExpired);
    return () => window.removeEventListener('customer:expired', onExpired);
  }, []);

  const value = useMemo(() => {
    const start = (res) => {
      setCustomerToken(res.token);
      setCustomer(res.customer);
      return res.customer;
    };
    return {
      customer,
      checking,
      login: async (email, password) => start(await api.post('/api/account/login', { email, password })),
      register: async (data) => start(await api.post('/api/account/register', data)),
      updateProfile: async (data) => {
        const next = await api.put('/api/account/me', data);
        setCustomer(next);
        return next;
      },
      refresh: async () => setCustomer(await api.get('/api/account/me')),
      logout: () => {
        setCustomerToken(null);
        setCustomer(null);
      },
    };
  }, [customer, checking]);

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export const useCustomer = () => useContext(CustomerContext);
