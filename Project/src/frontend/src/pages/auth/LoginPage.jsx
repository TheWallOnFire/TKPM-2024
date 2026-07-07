import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { LoadingOverlay } from '../../components/LoadingSpinner/LoadingSpinner';
import { Mail, Lock, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

export default function LoginPage() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/home';

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!form.email.trim()) return setError(t('auth.error.missingEmail'));
    if (form.password.length < 6) return setError(t('auth.error.passwordLength'));
    
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate(from);
    } catch (err) {
      setError('');
      toast.error(t(err.message || 'auth.error.loginFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      {loading && <LoadingOverlay text={t('auth.login.processing')} />}

      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">{t('auth.login.title')}</h2>
        <p className="text-sm text-on-surface-variant">{t('auth.login.subtitle')}</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container border border-error rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label={t('auth.login.email')} type="email" icon={Mail} required id="login-email"
          placeholder="you@example.com" value={form.email}
          disabled={loading}
          onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
        <Input label={t('auth.login.password')} type="password" icon={Lock} required id="login-password"
          placeholder="••••••••" value={form.password}
          disabled={loading}
          onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
          <div className="pt-2">
            <Button type="submit" fullWidth loading={loading} id="login-submit-btn">
              {loading ? t('auth.login.processing') : t('auth.login.submit')}
            </Button>
          </div>
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-primary hover:text-primary-fixed-dim transition-colors">
              {t('auth.login.forgotPassword')}
            </Link>
          </div>
        </form>



      <p className="text-center text-sm text-on-surface-variant mt-6">
        {t('auth.login.noAccount')} <Link to="/register" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">{t('auth.login.register')}</Link>
      </p>
    </div>
  );
}
