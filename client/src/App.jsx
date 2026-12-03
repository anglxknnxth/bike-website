import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ShopLayout from './components/ShopLayout';
import AdminLayout from './components/admin/AdminLayout';
import { useAuth } from './context/AuthContext';
import { useCustomer } from './context/CustomerContext';
import { Spinner } from './components/ui';

import Home from './pages/shop/Home';
import Shop from './pages/shop/Shop';
import ProductDetail from './pages/shop/ProductDetail';
import Cart from './pages/shop/Cart';
import Checkout from './pages/shop/Checkout';
import OrderSuccess from './pages/shop/OrderSuccess';
import OrderCancel from './pages/shop/OrderCancel';
import TrackOrder from './pages/shop/TrackOrder';
import About from './pages/shop/About';
import Contact from './pages/shop/Contact';
import NotFound from './pages/shop/NotFound';
import CustomerLogin from './pages/shop/CustomerLogin';
import Account from './pages/shop/Account';
import AccountOrder from './pages/shop/AccountOrder';
import InfoPage from './pages/shop/InfoPage';
import Reviews from './pages/shop/Reviews';
import AdminReviews from './pages/admin/Reviews';

import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Products from './pages/admin/Products';
import ProductForm from './pages/admin/ProductForm';
import Categories from './pages/admin/Categories';
import Orders from './pages/admin/Orders';
import OrderDetail from './pages/admin/OrderDetail';
import SiteContent from './pages/admin/SiteContent';
import Media from './pages/admin/Media';
import AdminAccount from './pages/admin/Account';
import Customers from './pages/admin/Customers';
import CustomerDetail from './pages/admin/CustomerDetail';
import Coupons from './pages/admin/Coupons';
import Reports from './pages/admin/Reports';
import Users from './pages/admin/Users';
import Activity from './pages/admin/Activity';
import Backups from './pages/admin/Backups';
import AdminPages from './pages/admin/Pages';
import OrderPrint from './pages/admin/OrderPrint';
import Deliveries from './pages/admin/Deliveries';
import ShippingRates from './pages/admin/Shipping';

function RequireAdmin({ children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <Spinner className="h-screen" />;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireCustomer({ children }) {
  const { customer, checking } = useCustomer();
  const location = useLocation();
  if (checking) return <Spinner />;
  if (!customer) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<ShopLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="product/:slug" element={<ProductDetail />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<RequireCustomer><Checkout /></RequireCustomer>} />
          <Route path="login" element={<CustomerLogin />} />
          <Route path="register" element={<CustomerLogin mode="register" />} />
          <Route path="account" element={<RequireCustomer><Account /></RequireCustomer>} />
          <Route path="account/orders/:orderNumber" element={<RequireCustomer><AccountOrder /></RequireCustomer>} />
          <Route path="order/success" element={<OrderSuccess />} />
          <Route path="order/cancel" element={<OrderCancel />} />
          <Route path="track" element={<TrackOrder />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="page/:slug" element={<InfoPage />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="admin/login" element={<Login />} />
        <Route path="admin/orders/:id/print" element={<RequireAdmin><OrderPrint /></RequireAdmin>} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="categories" element={<Categories />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="content" element={<SiteContent />} />
          <Route path="media" element={<Media />} />
          <Route path="account" element={<AdminAccount />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="deliveries" element={<Deliveries />} />
          <Route path="shipping" element={<ShippingRates />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="reports" element={<Navigate to="/admin/reports/sales" replace />} />
          <Route path="reports/:section" element={<Reports />} />
          <Route path="pages" element={<AdminPages />} />
          <Route path="users" element={<Users />} />
          <Route path="activity" element={<Activity />} />
          <Route path="backups" element={<Backups />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </>
  );
}
