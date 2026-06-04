import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';
import { ShoppingBag, Search, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';

export default function OrderListPage() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('status') || '';
  const [filterStatus, setFilterStatus] = useState(statusParam);

  useEffect(() => {
    loadOrders();
  }, [page, filterStatus]);

  useEffect(() => {
    setFilterStatus(statusParam);
    setPage(1);
  }, [statusParam]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await adminService.getOrders(page, 20, filterStatus);
      setOrders(res.orders || []);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err) {
      toast.error('Không thể tải danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'PAID': return <span className="bg-success/10 text-success border border-success/20 px-2 py-1 rounded text-xs font-bold">PAID</span>;
      case 'COMPLETED': return <span className="bg-success/10 text-success border border-success/20 px-2 py-1 rounded text-xs font-bold">{t('admin.status.completed')}</span>;
      case 'PENDING': return <span className="bg-warning/10 text-warning border border-warning/20 px-2 py-1 rounded text-xs font-bold">{t('admin.status.pending')}</span>;
      case 'FAILED': return <span className="bg-error-container text-on-error-container text-error border border-error/20 px-2 py-1 rounded text-xs font-bold">{t('admin.status.failed')}</span>;
      case 'EXPIRED': return <span className="bg-surface-container text-on-surface-variant border border-outline-variant px-2 py-1 rounded text-xs font-bold">EXPIRED</span>;
      case 'CANCELLED': return <span className="bg-error-container text-on-error-container text-error border border-error/20 px-2 py-1 rounded text-xs font-bold">{t('admin.status.cancelled')}</span>;
      default: return <span className="bg-surface-container text-on-surface px-2 py-1 rounded text-xs font-bold">{status}</span>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sora text-3xl font-bold text-on-surface flex items-center gap-2">
            <ShoppingBag size={28} className="text-secondary" /> {t('admin.orders')}
          </h2>
          <p className="text-on-surface-variant mt-1">Quản lý giao dịch và đơn đặt vé</p>
        </div>
        <div className="flex gap-3">
          <select
            value={filterStatus}
            onChange={e => {
              const value = e.target.value;
              setFilterStatus(value);
              setPage(1);
              setSearchParams(value ? { status: value } : {});
            }}
            className="bg-surface-container text-on-surface border border-outline-variant rounded-xl px-4 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer text-sm font-semibold"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PAID">Đã thanh toán (PAID)</option>
            <option value="COMPLETED">Đã thanh toán (COMPLETED)</option>
            <option value="PENDING">Chờ xử lý (PENDING)</option>
            <option value="FAILED">Thất bại (FAILED)</option>
            <option value="CANCELLED">Đã hủy (CANCELLED)</option>
            <option value="EXPIRED">Hết hạn (EXPIRED)</option>
          </select>
        </div>
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-surface-container">
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.table.id')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.table.customer')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.table.concert')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.table.amount')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.table.time')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider text-center">{t('admin.table.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2C31]/50">
              {loading ? (
                <tr><td colSpan="6" className="py-8 text-center text-on-surface-variant">{t('common.loading')}</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-on-surface-variant">{t('common.noData')}</td></tr>
              ) : (
                orders.map(o => (
                  <tr key={o.id} className="hover:bg-surface-container/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-mono text-xs text-on-surface bg-surface-container border border-outline-variant px-2 py-1 rounded inline-block">
                        {o.id.substring(0, 8)}...
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-sm font-bold text-on-surface">{o.User?.fullName || o.guestName || 'Guest customer'}</div>
                      <div className="text-xs text-on-surface-variant">{o.User?.email || o.guestEmail || o.guestPhone || '-'}</div>
                    </td>
                    <td className="py-4 px-6 text-sm text-on-surface-variant max-w-[200px] truncate" title={o.Concert?.title}>
                      {o.Concert?.title}
                    </td>
                    <td className="py-4 px-6 text-sm font-bold text-primary-fixed-dim">
                      {formatCurrency(o.totalAmount)}
                    </td>
                    <td className="py-4 px-6 text-sm text-on-surface-variant">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="py-4 px-6 text-center">
                      {getStatusBadge(o.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-outline-variant flex justify-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i + 1)}
                className={`w-8 h-8 rounded-lg text-sm font-bold flex items-center justify-center transition-colors ${page === i + 1 ? 'bg-secondary text-on-secondary' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
