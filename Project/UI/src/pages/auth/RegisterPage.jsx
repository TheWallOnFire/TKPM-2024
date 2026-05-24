import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { Mail, Lock, User, Phone, Ticket } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '', role: 'AUDIENCE' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Vui lòng nhập họ tên';
    if (!form.email.trim()) e.email = 'Vui lòng nhập email';
    if (form.password.length < 6) e.password = 'Mật khẩu tối thiểu 6 ký tự';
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
    <div className="bg-[#121214]/80 backdrop-blur-[20px] border border-white/10 rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)] my-8">
      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-white mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">Đăng ký tài khoản</h2>
        <p className="text-sm text-on-surface-variant">Tạo tài khoản để mua vé concert</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container/20 border border-error/50 rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Họ và tên" icon={User} required id="register-name"
          placeholder="Nguyễn Văn A" value={form.name} error={errors.name} onChange={set('name')} />
        <Input label="Email" type="email" icon={Mail} required id="register-email"
          placeholder="you@example.com" value={form.email} error={errors.email} onChange={set('email')} />
        <Input label="Số điện thoại" type="tel" icon={Phone} id="register-phone"
          placeholder="0901234567" value={form.phone} onChange={set('phone')} />
        <Input label="Mật khẩu" type="password" icon={Lock} required id="register-password"
          placeholder="Tối thiểu 6 ký tự" value={form.password} error={errors.password} onChange={set('password')} />
        <Input label="Xác nhận mật khẩu" type="password" icon={Lock} required id="register-confirm"
          placeholder="Nhập lại mật khẩu" value={form.confirmPassword} error={errors.confirmPassword} onChange={set('confirmPassword')} />
        <Input label="Vai trò" select id="register-role" value={form.role} onChange={set('role')}
          options={[
            { value: 'AUDIENCE', label: '👤 Khán giả' },
            { value: 'ORGANIZER', label: '⚙️ Ban tổ chức' },
            { value: 'CHECKER', label: '📱 Nhân sự soát vé' },
          ]} />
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
