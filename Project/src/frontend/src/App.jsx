import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CartProvider } from './contexts/CartContext';
import { Toaster } from 'react-hot-toast';

import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';
import AdminLayout from './layouts/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';
import RootErrorBoundary from './components/RootErrorBoundary/RootErrorBoundary';

import HomePage from './pages/public/HomePage';
import ConcertDetailPage from './pages/public/ConcertDetailPage';
import CheckoutPage from './pages/public/CheckoutPage';
import PaymentResultPage from './pages/public/PaymentResultPage';
import PendingOrderPage from './pages/public/PendingOrderPage';
import MyTicketsPage from './pages/public/MyTicketsPage';
import ProfilePage from './pages/public/ProfilePage';
import SettingsPage from './pages/public/SettingsPage';
import CartPage from './pages/public/CartPage';
import ArtistsPage from './pages/public/ArtistsPage';
import ConcertsPage from './pages/public/ConcertsPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/admin/DashboardPage';
import ConcertListPage from './pages/admin/ConcertListPage';
import ConcertFormPage from './pages/admin/ConcertFormPage';
import GuestListPage from './pages/admin/GuestListPage';
import UserListPage from './pages/admin/UserListPage';
import OrderListPage from './pages/admin/OrderListPage';
import CheckinPage from './pages/checker/CheckinPage';
import ForbiddenPage from './pages/ForbiddenPage';

function AdminGuard() {
  return (
    <ProtectedRoute allowedRoles={['ADMIN', 'ORGANIZER']}>
      <AdminLayout />
    </ProtectedRoute>
  );
}

function AdminOnlyGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['ADMIN']}>
      {children}
    </ProtectedRoute>
  );
}

function CheckerGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['CHECKER', 'ADMIN']}>
      {children}
    </ProtectedRoute>
  );
}

function AudienceGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['AUDIENCE', 'ORGANIZER', 'ADMIN']}>
      {children}
    </ProtectedRoute>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <RootErrorBoundary />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'concerts', element: <ConcertsPage /> },
      { path: 'concerts/:id', element: <ConcertDetailPage /> },
      { path: 'artists', element: <ArtistsPage /> },
      { path: 'cart', element: <CartPage /> },
      {
        path: 'checkout',
        element: <CheckoutPage />,
      },
      { path: 'orders/pending/:id', element: <PendingOrderPage /> },
      { path: 'payment-result', element: <PaymentResultPage /> },
      {
        path: 'my-tickets',
        element: <AudienceGuard><MyTicketsPage /></AudienceGuard>,
      },
      {
        path: 'profile',
        element: <AudienceGuard><ProfilePage /></AudienceGuard>,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: 'checkin',
        element: <CheckerGuard><CheckinPage /></CheckerGuard>,
      },
      { path: '403', element: <ForbiddenPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    errorElement: <RootErrorBoundary />,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminGuard />,
    errorElement: <RootErrorBoundary />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'concerts', element: <ConcertListPage /> },
      { path: 'concerts/new', element: <ConcertFormPage /> },
      { path: 'concerts/:id/edit', element: <ConcertFormPage /> },
      { path: 'guests', element: <GuestListPage /> },
      { path: 'users', element: <AdminOnlyGuard><UserListPage /></AdminOnlyGuard> },
      { path: 'orders', element: <OrderListPage /> },
    ],
  },
]);

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <RouterProvider router={router} />
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: 'var(--color-surface)',
                  color: 'var(--color-on-surface)',
                  border: '1px solid rgba(157, 0, 255, 0.2)',
                  borderRadius: '12px',
                },
              }}
            />
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
