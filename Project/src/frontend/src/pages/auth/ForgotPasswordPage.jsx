import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { LoadingOverlay } from '../../components/LoadingSpinner/LoadingSpinner';
import { Mail, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import authService from '../../services/authService';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!email.trim()) return setError(t('auth.error.missingEmail', 'Vui lòng nhập email.'));
    
    setError('');
    setSuccessMessage('');
    setLoading(true);
    
    try {
      const res = await authService.forgotPassword(email);
      setSuccessMessage(res.message || 'Nếu email có trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi đến hộp thư của bạn.');
      setEmail('');
    } catch (err) {
      setError('');
      toast.error(err.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      {loading && <LoadingOverlay text="Đang xử lý..." />}

      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">Quên Mật Khẩu</h2>
        <p className="text-sm text-on-surface-variant">Nhập email của bạn để nhận hướng dẫn đặt lại mật khẩu.</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container border border-error rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      {successMessage ? (
        <div className="text-center space-y-6">
          <div className="p-4 bg-primary-container/20 text-on-surface border border-primary/30 rounded-lg text-sm">
            {successMessage}
          </div>
          <Link to="/login">
            <Button fullWidth>Quay lại Đăng nhập</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input 
            label="Email" 
            type="email" 
            icon={Mail} 
            required 
            placeholder="you@example.com" 
            value={email}
            disabled={loading}
            onChange={e => setEmail(e.target.value)} 
          />
          <div className="pt-2">
            <Button type="submit" fullWidth loading={loading}>
              {loading ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </Button>
          </div>
        </form>
      )}

      {!successMessage && (
        <p className="text-center text-sm text-on-surface-variant mt-6">
          Nhớ mật khẩu? <Link to="/login" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">Đăng nhập</Link>
        </p>
      )}
    </div>
  );
}
