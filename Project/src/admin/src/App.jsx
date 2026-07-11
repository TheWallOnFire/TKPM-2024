import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';
import RootErrorBoundary from './components/RootErrorBoundary/RootErrorBoundary';
import { LoadingSpinner } from './components/LoadingSpinner/LoadingSpinner';
import AdminLayout from './AdminLayout';
import AdminLoginPage from './pages/AdminLoginPage';
import DashboardPage from './pages/DashboardPage';
import ConcertListPage from './pages/ConcertListPage';
import ConcertFormPage from './pages/ConcertFormPage';

import UserListPage from './pages/UserListPage';
import CheckerStaffPage from './pages/CheckerStaffPage';
import CheckerDetailPage from './pages/CheckerDetailPage';
import OrderListPage from './pages/OrderListPage';
import ArtistListPage from './pages/ArtistListPage';
import ArtistFormPage from './pages/ArtistFormPage';
import ArtistPresskitPage from './pages/ArtistPresskitPage';

function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-background text-on-surface flex items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-outline-variant bg-surface p-8 text-center shadow-xl">
        <h1 className="font-sora text-2xl font-bold">403</h1>
        <p className="mt-2 text-on-surface-variant">Bạn không có quyền truy cập trang quản trị.</p>
      </div>
    </div>
  );
}

function LocalhostOnly({ children }) {
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  return isLocalhost ? children : <ForbiddenPage />;
}

function AdminGuard() {
  return (
    <LocalhostOnly>
      <ProtectedRoute allowedRoles={['ADMIN', 'ORGANIZER']} loginPath="/admin/login">
        <AdminLayout />
      </ProtectedRoute>
    </LocalhostOnly>
  );
}

function AdminOnlyGuard({ children }) {
  return (
    <ProtectedRoute allowedRoles={['ADMIN']} loginPath="/admin/login">
      {children}
    </ProtectedRoute>
  );
}

function RootRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (user?.role === 'ADMIN' || user?.role === 'ORGANIZER') {
    return <Navigate to="/admin" replace />;
  }

  return <Navigate to="/admin/login" replace />;
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
    errorElement: <RootErrorBoundary />,
  },
  {
    path: '/login',
    element: <Navigate to="/admin/login" replace />,
    errorElement: <RootErrorBoundary />,
  },
  {
    path: '/admin/login',
    element: <LocalhostOnly><AdminLoginPage /></LocalhostOnly>,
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

      { path: 'users', element: <AdminOnlyGuard><UserListPage /></AdminOnlyGuard> },
      { path: 'checkers', element: <AdminOnlyGuard><CheckerStaffPage /></AdminOnlyGuard> },
      { path: 'checkers/:id', element: <AdminOnlyGuard><CheckerDetailPage /></AdminOnlyGuard> },
      { path: 'orders', element: <OrderListPage /> },
      { path: 'artists', element: <ArtistListPage /> },
      { path: 'artists/new', element: <ArtistFormPage /> },
      { path: 'artists/presskit', element: <ArtistPresskitPage /> },
      { path: 'artists/:id/edit', element: <ArtistFormPage /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <RouterProvider router={router} />
          <Toaster position="bottom-right" />
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
