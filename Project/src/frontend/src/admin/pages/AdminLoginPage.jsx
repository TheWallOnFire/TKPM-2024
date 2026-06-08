import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { LoadingOverlay } from '../../components/LoadingSpinner/LoadingSpinner';
import { useAuth } from '../../contexts/AuthContext';

export default function AdminLoginPage() {
  const { user, isAuthenticated, loginAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const from = location.state?.from?.pathname || '/admin';

  if (isAuthenticated && ['ADMIN', 'ORGANIZER'].includes(user?.role)) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await loginAdmin(form.email, form.password);
      navigate(from.startsWith('/admin') ? from : '/admin', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Cannot sign in to admin portal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex items-center justify-center px-4">
      {loading && <LoadingOverlay text="Signing in..." />}
      <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-primary">
            <ShieldCheck size={30} />
          </div>
          <h1 className="font-sora text-2xl font-bold">TicketBox Admin</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Localhost-only management portal</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <Input
            id="admin-email"
            label="Email"
            type="email"
            icon={Mail}
            required
            value={form.email}
            onChange={(event) => setForm(prev => ({ ...prev, email: event.target.value }))}
            placeholder="admin@ticketbox.vn"
          />
          <Input
            id="admin-password"
            label="Password"
            type="password"
            icon={Lock}
            required
            value={form.password}
            onChange={(event) => setForm(prev => ({ ...prev, password: event.target.value }))}
            placeholder="Password"
          />
          <Button type="submit" fullWidth loading={loading}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
