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
    
    // Chuyển sang bước nhập OTP thay vì gọi API ngay
    setStep(2);
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (otp !== '123456') {
      setError('Mã OTP không chính xác (Gợi ý: 123456)');
      return;
    }
    
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(err.message);
      setStep(1); // Quay lại bước 1 nếu lỗi từ server
    } finally {
      setLoading(false);
    }
  };

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  return (
    <div className="bg-[#121214]/80 backdrop-blur-[20px] border border-white/10 rounded-[24px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)] my-8 relative overflow-hidden">
      <div className="text-center mb-8 relative z-10">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-white mb-4 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          {step === 1 ? <Ticket size={28} /> : <Lock size={28} />}
        </div>
        <h2 className="font-sora text-2xl font-bold text-on-surface mb-2">
          {step === 1 ? 'Đăng ký tài khoản' : 'Xác thực OTP'}
        </h2>
        <p className="text-sm text-on-surface-variant">
          {step === 1 ? 'Tạo tài khoản để mua vé concert' : `Mã xác thực đã được gửi đến ${form.email}`}
        </p>
      </div>

      {error && (
        <div className="mb-6 p-3 bg-error-container/20 border border-error/50 rounded-lg text-error text-sm text-center relative z-10 animate-in fade-in zoom-in duration-300">
          {error}
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={handleSubmit} className="space-y-4 relative z-10 animate-in slide-in-from-left-4 fade-in duration-300">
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
            <Button type="submit" fullWidth id="register-submit-btn">Tiếp tục</Button>
          </div>
          <p className="text-center text-sm text-on-surface-variant mt-6">
            Đã có tài khoản? <Link to="/login" className="font-bold text-primary hover:text-primary-fixed-dim transition-colors">Đăng nhập</Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleVerifyOTP} className="space-y-6 relative z-10 animate-in slide-in-from-right-4 fade-in duration-300">
          <div className="bg-surface-container-low p-6 rounded-xl border border-[#2C2C31]">
            <label className="block text-sm font-bold text-on-surface mb-3 text-center">Nhập mã gồm 6 chữ số</label>
            <input 
              type="text" 
              maxLength="6"
              className="w-full bg-[#1A1A1E] text-on-surface border border-outline-variant rounded-xl px-4 py-4 text-center text-2xl font-sora tracking-[1em] focus:outline-none focus:border-primary transition-colors focus:shadow-[0_0_15px_rgba(157,0,255,0.2)]"
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
            <div className="text-center mt-4">
              <span className="text-xs text-on-surface-variant">Không nhận được mã? </span>
              <button type="button" className="text-xs font-bold text-primary hover:underline" onClick={() => toast.success('Đã gửi lại mã (Mock)')}>Gửi lại</button>
            </div>
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)} disabled={loading}>
              Quay lại
            </Button>
            <Button type="submit" className="flex-1" loading={loading} disabled={otp.length !== 6}>
              Xác thực
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
