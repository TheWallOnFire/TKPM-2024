import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { LoadingOverlay } from '../../components/LoadingSpinner/LoadingSpinner';
import { Mail, Lock, User, Phone, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

export default function RegisterPage() {
  const { t } = useLanguage();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');

  const isValidPassword = (pwd) => {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    return regex.test(pwd);
  };

  const isValidFullName = (name) => {
    const trimmed = (name || '').trim();
    return trimmed.length >= 2 && trimmed.length <= 100;
  };

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) {
      e.fullName = t('auth.error.missingName');
    } else if (!isValidFullName(form.fullName)) {
      e.fullName = 'Full name must be 2-100 characters';
    }
    if (!form.email.trim()) e.email = t('auth.error.missingEmail');
    if (!isValidPassword(form.password)) e.password = t('auth.error.passwordComplexity');
    if (form.password !== form.confirmPassword) e.confirmPassword = t('auth.error.passwordMismatch');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!validate()) return;
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/home');
    } catch (err) {
      setError('');
      toast.error(t(err.message || 'auth.error.registerFailed'));
    } finally {
      setLoading(false);
    }
  };

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  return (
    <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)] my-8">
      {loading && <LoadingOverlay text={t('auth.register.processing')} />}

      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">{t('auth.register.title')}</h2>
        <p className="text-sm text-on-surface-variant">{t('auth.register.subtitle')}</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container border border-error rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label={t('auth.register.name')} icon={User} required id="register-fullName"
          placeholder={t('auth.register.namePlaceholder')} value={form.fullName} error={errors.fullName} disabled={loading} onChange={set('fullName')} />
        <Input label={t('auth.register.email')} type="email" icon={Mail} required id="register-email"
          placeholder="you@example.com" value={form.email} error={errors.email} disabled={loading} onChange={set('email')} />
        <Input label={t('auth.register.phone')} type="tel" icon={Phone} id="register-phone"
          placeholder={t('auth.register.phonePlaceholder')} value={form.phone} disabled={loading} onChange={set('phone')} />
        <Input label={t('auth.register.password')} type="password" icon={Lock} required id="register-password"
          placeholder={t('auth.register.passwordPlaceholder')} value={form.password} error={errors.password} disabled={loading} onChange={set('password')} />
        <Input label={t('auth.register.confirm')} type="password" icon={Lock} required id="register-confirm"
          placeholder={t('auth.register.confirmPlaceholder')} value={form.confirmPassword} error={errors.confirmPassword} disabled={loading} onChange={set('confirmPassword')} />
        <div className="pt-4">
          <Button type="submit" fullWidth loading={loading} id="register-submit-btn">
            {loading ? t('auth.register.processing') : t('auth.register.submit')}
          </Button>
        </div>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-6">
        {t('auth.register.hasAccount')} <Link to="/login" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">{t('auth.register.login')}</Link>
      </p>
    </div>
  );
}
