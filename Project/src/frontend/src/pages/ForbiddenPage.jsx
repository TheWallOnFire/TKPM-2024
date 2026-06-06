import { Link } from 'react-router-dom';
import { ShieldAlert, Home } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { isAdminRole } from '../utils/user';

export default function ForbiddenPage() {
  const { role } = useAuth();
  
  const getHomeLink = () => {
    if (isAdminRole(role)) return '/admin';
    if (role === 'CHECKER') return '/checkin';
    if (role === 'AUDIENCE') return '/home';
    return '/';
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 selection:bg-primary-container selection:text-on-primary-container relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-error/10 blur-[120px] rounded-full pointer-events-none -z-10" />

      <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-[24px] p-8 md:p-12 shadow-[0_8px_32px_rgba(0,0,0,0.5)] max-w-md w-full text-center relative z-10">
        <div className="w-20 h-20 mx-auto rounded-2xl bg-error-container/20 flex items-center justify-center text-error mb-6 border border-error/20 shadow-[0_0_20px_rgba(255,0,0,0.1)]">
          <ShieldAlert size={40} />
        </div>
        
        <h1 className="font-sora text-3xl font-extrabold text-on-surface mb-4">
          403
        </h1>
        <h2 className="font-sora text-xl font-bold text-on-surface mb-3">
          Không có quyền truy cập
        </h2>
        
        <p className="text-on-surface-variant text-sm mb-8 leading-relaxed">
          Rất tiếc, bạn không có đủ quyền hạn để xem trang này. Vui lòng liên hệ với ban quản trị nếu bạn cho rằng đây là một sự nhầm lẫn.
        </p>
        
        <Link 
          to={getHomeLink()} 
          className="inline-flex items-center justify-center gap-2 w-full px-6 py-3.5 bg-primary text-on-primary rounded-xl font-bold hover:shadow-[0_0_20px_rgba(157,0,255,0.4)] transition-all"
        >
          <Home size={18} /> Quay về Trang chủ
        </Link>
      </div>
    </div>
  );
}
