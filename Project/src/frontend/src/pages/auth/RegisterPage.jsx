import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { Mail, Lock, User, Phone, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';

export default function RegisterPage() {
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

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
    if (!form.email.trim()) e.email = 'Vui lòng nhập email';
    if (!isValidPassword(form.password)) e.password = 'Mật khẩu phải có ít nhất 8 ký tự, chứa ít nhất một chữ hoa, một chữ thường và một số.';
    if (form.password !== form.confirmPassword) e.confirmPassword = 'Mật khẩu không khớp';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  return (
    <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)] my-8">
      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-white mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">Đăng ký tài khoản</h2>
        <p className="text-sm text-on-surface-variant">Tạo tài khoản để mua vé concert</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container border border-error rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Họ và tên" icon={User} required id="register-fullName"
          placeholder="Nguyễn Văn A" value={form.fullName} error={errors.fullName} onChange={set('fullName')} />
        <Input label="Email" type="email" icon={Mail} required id="register-email"
          placeholder="you@example.com" value={form.email} error={errors.email} onChange={set('email')} />
        <Input label="Số điện thoại" type="tel" icon={Phone} id="register-phone"
          placeholder="0901234567" value={form.phone} onChange={set('phone')} />
        <Input label="Mật khẩu" type="password" icon={Lock} required id="register-password"
          placeholder="Tối thiểu 8 ký tự, có chữ hoa, thường & số" value={form.password} error={errors.password} onChange={set('password')} />
        <Input label="Xác nhận mật khẩu" type="password" icon={Lock} required id="register-confirm"
          placeholder="Nhập lại mật khẩu" value={form.confirmPassword} error={errors.confirmPassword} onChange={set('confirmPassword')} />
        <div className="pt-4">
          <Button type="submit" fullWidth loading={loading} id="register-submit-btn">Đăng ký</Button>
        </div>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-6">
        Đã có tài khoản? <Link to="/login" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">Đăng nhập</Link>
      </p>
    </div>
  );
}
