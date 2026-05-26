import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { Mail, Lock, Ticket } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim()) return setError('Vui lòng nhập email');
    if (form.password.length < 6) return setError('Mật khẩu tối thiểu 6 ký tự');
    
    setError('');
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      if (user.role === 'ORGANIZER') navigate('/admin');
      else if (user.role === 'CHECKER') navigate('/checkin');
      else navigate(from);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#121214]/80 backdrop-blur-[20px] border border-white/10 rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      <div className="text-center mb-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-white mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Ticket size={28} />
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">Đăng nhập</h2>
        <p className="text-sm text-on-surface-variant">Chào mừng trở lại TicketBox</p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container/20 border border-error/50 rounded-lg text-error text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Email" type="email" icon={Mail} required id="login-email"
          placeholder="you@example.com" value={form.email}
          onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
        <Input label="Mật khẩu" type="password" icon={Lock} required id="login-password"
          placeholder="••••••••" value={form.password}
          onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
        <div className="pt-2">
          <Button type="submit" fullWidth loading={loading} id="login-submit-btn">Đăng nhập</Button>
        </div>
      </form>

      <div className="flex items-center gap-4 my-6">
        <div className="flex-1 h-px bg-[#2C2C31]"></div>
        <span className="text-xs font-semibold text-outline-variant uppercase tracking-wider">hoặc</span>
        <div className="flex-1 h-px bg-[#2C2C31]"></div>
      </div>

      <div className="bg-[#1A1A1E] rounded-xl p-4 border border-[#2C2C31]">
        <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-3 text-center">Tài khoản demo:</p>
        <div className="flex flex-col gap-2">
          <button type="button" className="w-full py-2 text-sm font-medium text-on-surface bg-[#121214] border border-[#2C2C31] rounded-lg hover:border-primary transition-colors text-left px-4" onClick={() => setForm({ email: 'an@example.com', password: '123456' })}>
            👤 Khán giả
          </button>
          <button type="button" className="w-full py-2 text-sm font-medium text-on-surface bg-[#121214] border border-[#2C2C31] rounded-lg hover:border-tertiary transition-colors text-left px-4" onClick={() => setForm({ email: 'admin@ticketbox.vn', password: 'admin123' })}>
            ⚙️ Admin
          </button>
          <button type="button" className="w-full py-2 text-sm font-medium text-on-surface bg-[#121214] border border-[#2C2C31] rounded-lg hover:border-secondary transition-colors text-left px-4" onClick={() => setForm({ email: 'checker@ticketbox.vn', password: 'checker123' })}>
            📱 Checker
          </button>
        </div>
      </div>

      <p className="text-center text-sm text-on-surface-variant mt-6">
        Chưa có tài khoản? <Link to="/register" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">Đăng ký ngay</Link>
      </p>
    </div>
  );
}
