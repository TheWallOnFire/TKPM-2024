import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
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
import MyTicketsPage from './pages/public/MyTicketsPage';
import ProfilePage from './pages/public/ProfilePage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/admin/DashboardPage';
import ConcertListPage from './pages/admin/ConcertListPage';
import ConcertFormPage from './pages/admin/ConcertFormPage';
import GuestListPage from './pages/admin/GuestListPage';
import ArtistBioPage from './pages/admin/ArtistBioPage';
import UserListPage from './pages/admin/UserListPage';
import OrderListPage from './pages/admin/OrderListPage';
import CheckinPage from './pages/checker/CheckinPage';
import ForbiddenPage from './pages/ForbiddenPage';

function AdminGuard() {
  return (
    <ProtectedRoute allowedRoles={['ORGANIZER']}>
      <AdminLayout />
    </ProtectedRoute>
  );
}

function CheckerGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['CHECKER', 'ORGANIZER']}>
      {children}
    </ProtectedRoute>
  );
}

function AudienceGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['AUDIENCE', 'ORGANIZER']}>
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
      { path: 'concerts/:id', element: <ConcertDetailPage /> },
      {
        path: 'checkout',
        element: <AudienceGuard><CheckoutPage /></AudienceGuard>,
      },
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
      { path: 'artist-bio', element: <ArtistBioPage /> },
      { path: 'users', element: <UserListPage /> },
      { path: 'orders', element: <OrderListPage /> },
    ],
  },
]);

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1A1A1E',
              color: '#e2e2e5',
              border: '1px solid rgba(157, 0, 255, 0.2)',
              borderRadius: '12px',
            },
          }}
        />
      </AuthProvider>
    </LanguageProvider>
  );
}
