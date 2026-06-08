import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CartProvider } from './contexts/CartContext';
import { Toaster } from 'react-hot-toast';

import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';
import AdminLayout from './admin/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';
import RootErrorBoundary from './components/RootErrorBoundary/RootErrorBoundary';
import { LoadingSpinner } from './components/LoadingSpinner/LoadingSpinner';
import { useAuth } from './contexts/AuthContext';

import HomePage from './pages/public/HomePage';
import ConcertDetailPage from './pages/public/ConcertDetailPage';
import CheckoutPage from './pages/public/CheckoutPage';
import PaymentResultPage from './pages/public/PaymentResultPage';
import PendingOrderPage from './pages/public/PendingOrderPage';
import TicketDetailPage from './pages/public/TicketDetailPage';
import MyTicketsPage from './pages/public/MyTicketsPage';
import ProfilePage from './pages/public/ProfilePage';
import TransactionHistoryPage from './pages/public/TransactionHistoryPage';
import SettingsPage from './pages/public/SettingsPage';
import CartPage from './pages/public/CartPage';
import ArtistsPage from './pages/public/ArtistsPage';
import ArtistDetailPage from './pages/public/ArtistDetailPage';
import ConcertsPage from './pages/public/ConcertsPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './admin/pages/DashboardPage';
import ConcertListPage from './admin/pages/ConcertListPage';
import ConcertFormPage from './admin/pages/ConcertFormPage';
import GuestListPage from './admin/pages/GuestListPage';
import UserListPage from './admin/pages/UserListPage';
import CheckerStaffPage from './admin/pages/CheckerStaffPage';
import CheckerDetailPage from './admin/pages/CheckerDetailPage';
import OrderListPage from './admin/pages/OrderListPage';
import CheckinPage from './pages/checker/CheckinPage';
import ForbiddenPage from './pages/ForbiddenPage';
import NotFoundPage from './pages/NotFoundPage';
import UserHomePage from './pages/public/UserHomePage';
import MockPaymentPage from './pages/public/MockPaymentPage';
import ArtistListPage from './admin/pages/ArtistListPage';
import ArtistFormPage from './admin/pages/ArtistFormPage';
import AdminLoginPage from './admin/pages/AdminLoginPage';

function isLocalhostAdminHost() {
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function AdminGuard() {
  if (!isLocalhostAdminHost()) {
    return <ForbiddenPage />;
  }

  return (
    <ProtectedRoute allowedRoles={['ADMIN', 'ORGANIZER']} loginPath="/admin/login">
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
    <ProtectedRoute allowedRoles={['CHECKER']}>
      {children}
    </ProtectedRoute>
  );
}

function AudienceGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['AUDIENCE']}>
      {children}
    </ProtectedRoute>
  );
}

function PublicRoleGate({ children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (user?.role === 'CHECKER') {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === 'ADMIN' || user?.role === 'ORGANIZER') {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === 'AUDIENCE') {
    return <Navigate to="/home" replace />;
  }

  return children;
}

const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RootErrorBoundary />,
    children: [
      { index: true, element: <PublicRoleGate><HomePage /></PublicRoleGate> },
      {
        element: <MainLayout />,
        children: [
          { path: 'home', element: <AudienceGuard><UserHomePage /></AudienceGuard> },
          { path: 'concerts', element: <AudienceGuard><ConcertsPage /></AudienceGuard> },
          { path: 'concerts/:id', element: <AudienceGuard><ConcertDetailPage /></AudienceGuard> },
          { path: 'artists', element: <AudienceGuard><ArtistsPage /></AudienceGuard> },
          { path: 'artists/:id', element: <AudienceGuard><ArtistDetailPage /></AudienceGuard> },
          { path: 'cart', element: <AudienceGuard><CartPage /></AudienceGuard> },
          {
            path: 'checkout',
            element: <AudienceGuard><CheckoutPage /></AudienceGuard>,
          },
          { path: 'orders/pending/:id', element: <AudienceGuard><PendingOrderPage /></AudienceGuard> },
          { path: 'payment-result', element: <AudienceGuard><PaymentResultPage /></AudienceGuard> },
          { path: 'mock-payment', element: <AudienceGuard><MockPaymentPage /></AudienceGuard> },
          {
            path: 'my-tickets',
            element: <AudienceGuard><MyTicketsPage /></AudienceGuard>,
          },
          {
            path: 'my-tickets/:id',
            element: <AudienceGuard><TicketDetailPage /></AudienceGuard>,
          },
          {
            path: 'profile',
            element: <AudienceGuard><ProfilePage /></AudienceGuard>,
          },
          {
            path: 'history',
            element: <AudienceGuard><TransactionHistoryPage /></AudienceGuard>,
          },
          {
            path: 'settings',
            element: <AudienceGuard><SettingsPage /></AudienceGuard>,
          },
          { path: '403', element: <ForbiddenPage /> },
        ],
      },
    ],
  },
  {
    path: '/checkin',
    element: <CheckerGuard><CheckinPage /></CheckerGuard>,
    errorElement: <RootErrorBoundary />,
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
    path: '/admin/login',
    element: isLocalhostAdminHost() ? <AdminLoginPage /> : <ForbiddenPage />,
    errorElement: <RootErrorBoundary />,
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
      { path: 'checkers', element: <AdminOnlyGuard><CheckerStaffPage /></AdminOnlyGuard> },
      { path: 'checkers/:id', element: <AdminOnlyGuard><CheckerDetailPage /></AdminOnlyGuard> },
      { path: 'orders', element: <OrderListPage /> },
      { path: 'artists', element: <ArtistListPage /> },
      { path: 'artists/new', element: <ArtistFormPage /> },
      { path: 'artists/:id/edit', element: <ArtistFormPage /> },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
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
              position="bottom-right"
              toastOptions={{
                style: {
                  background: 'var(--color-surface)',
                  color: 'var(--color-on-surface)',
                  border: '1px solid rgba(157, 0, 255, 0.2)',
                  borderRadius: '12px',
                },
              }}
              containerStyle={{ pointerEvents: 'none' }}
            />
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
