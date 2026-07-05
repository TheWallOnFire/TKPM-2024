import { useRouteError, Link } from 'react-router-dom';
import Button from '../Button/Button';
import { AlertTriangle, Home } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export default function RootErrorBoundary() {
  const error = useRouteError();
  const { t } = useLanguage();

  return (
    <div className="flex-center" style={{ minHeight: '100vh', textAlign: 'center', backgroundColor: '#050505', color: '#e2e2e5' }}>
      <div className="bg-surface/80 border border-outline-variant p-10 rounded-[24px] shadow-2xl max-w-md w-full mx-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-error-container text-on-error-container flex items-center justify-center text-error mb-6">
          <AlertTriangle size={32} />
        </div>
        <h1 className="font-sora text-2xl font-bold mb-2">{t('error.title') || 'Đã xảy ra lỗi!'}</h1>
        <p className="text-on-surface-variant mb-6 text-sm">
          {error?.status === 404 
            ? t('error.404') || 'Trang bạn tìm kiếm không tồn tại hoặc đã bị xóa.' 
            : t('error.500') || 'Hệ thống gặp sự cố trong quá trình xử lý yêu cầu của bạn.'}
        </p>
        {error?.message && (
          <div className="mb-6 p-3 bg-surface-container rounded-lg border border-outline-variant text-left">
            <p className="text-xs font-mono text-error break-words">{error.message}</p>
          </div>
        )}
        <div className="flex justify-center">
          <Link to="/">
            <Button>
              <Home size={18} className="mr-2 inline" />
              {t('payment.home') || 'Về trang chủ'}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
