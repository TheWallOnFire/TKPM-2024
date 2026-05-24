import { Link } from 'react-router-dom';
import Button from '../components/Button/Button';
import { ShieldAlert, Home } from 'lucide-react';

export default function ForbiddenPage() {
  return (
    <div className="page flex-center" style={{ minHeight: '80vh', textAlign: 'center' }}>
      <div>
        <ShieldAlert size={64} style={{ color: 'var(--color-error)', marginBottom: 'var(--space-4)' }} />
        <h2>403 — Không có quyền truy cập</h2>
        <p className="text-muted" style={{ margin: 'var(--space-4) 0 var(--space-6)' }}>
          Bạn không có quyền truy cập trang này. Vui lòng liên hệ quản trị viên.
        </p>
        <Link to="/"><Button><Home size={16} /> Về trang chủ</Button></Link>
      </div>
    </div>
  );
}
