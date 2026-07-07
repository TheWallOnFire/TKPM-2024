import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { LoadingOverlay } from '../../components/LoadingSpinner/LoadingSpinner';
import { Lock, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import authService from '../../services/authService';

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      toast.error('Đường dẫn không hợp lệ hoặc không có mã xác nhận.');
      navigate('/login');
    }
  }, [token, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    
    if (form.newPassword.length < 8) {
      return setError('Mật khẩu phải có ít nhất 8 ký tự.');
    }
    if (form.newPassword !== form.confirmPassword) {
      return setError('Mật khẩu xác nhận không khớp.');
    }

    // Check basic password strength rules (at least one uppercase, one lowercase, one number)
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!regex.test(form.newPassword)) {
      return setError('Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 chữ thường và 1 số.');
    }

    setError('');
    setLoading(true);
    
    try {
      await authService.resetPassword(token, form.newPassword);
      setSuccess(true);
      toast.success('Mật khẩu đã được đặt lại thành công!');
    } catch (err) {
      setError('');
      toast.error(err.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) return null;

  return (
    <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      {loading && <LoadingOverlay text="Đang xử lý..." />}

      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">Đặt Lại Mật Khẩu</h2>
        <p className="text-sm text-on-surface-variant">Vui lòng nhập mật khẩu mới của bạn.</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container border border-error rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      {success ? (
        <div className="text-center space-y-6">
          <p className="text-sm text-on-surface">Mật khẩu của bạn đã được đặt lại thành công.</p>
          <Link to="/login">
            <Button fullWidth>Chuyển đến Đăng nhập</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input 
            label="Mật khẩu mới" 
            type="password" 
            icon={Lock} 
            required 
            placeholder="••••••••" 
            value={form.newPassword}
            disabled={loading}
            onChange={e => setForm(p => ({ ...p, newPassword: e.target.value }))} 
          />
          <Input 
            label="Xác nhận mật khẩu mới" 
            type="password" 
            icon={Lock} 
            required 
            placeholder="••••••••" 
            value={form.confirmPassword}
            disabled={loading}
            onChange={e => setForm(p => ({ ...p, confirmPassword: e.target.value }))} 
          />
          <div className="pt-2">
            <Button type="submit" fullWidth loading={loading}>
              {loading ? 'Đang cập nhật...' : 'Xác nhận Đổi mật khẩu'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
