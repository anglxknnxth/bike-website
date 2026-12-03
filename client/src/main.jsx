import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './app';
import { SettingsProvider } from './context/settingsContext';
import { CartProvider } from './context/cartContext';
import { AuthProvider } from './context/authContext';
import { CustomerProvider } from './context/customerContext';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SettingsProvider>
        <AuthProvider>
          <CustomerProvider>
            <CartProvider>
              <App />
              <Toaster position="bottom-center" toastOptions={{ style: { borderRadius: '4px', fontSize: '14px' } }} />
            </CartProvider>
          </CustomerProvider>
        </AuthProvider>
      </SettingsProvider>
    </BrowserRouter>
  </StrictMode>,
);
