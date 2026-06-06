import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import orderService from '../../services/orderService';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import Pagination from '../../components/Pagination/Pagination';
import { formatDate } from '../../utils/formatDate';
import { History, Receipt, Calendar, Ticket, Hash, AlertCircle, Filter } from 'lucide-react';

const PAGE_SIZE = 10;

export default function TransactionHistoryPage() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [maxKnownPage, setMaxKnownPage] = useState(1);
  const [pagination, setPagination] = useState({ nextCursor: null, hasMore: false, limit: PAGE_SIZE });
  const pageCacheRef = useRef(new Map());
  const cursorByPageRef = useRef(new Map([[1, null]]));

  const fetchOrders = async (targetPage = 1) => {
    // If status filter changed, we might not want to use cached pages from a different status.
    // For simplicity, we can just clear cache when status changes.
    const cacheKey = `${targetPage}_${statusFilter}`;
    const cached = pageCacheRef.current.get(cacheKey);
    
    if (cached) {
      setOrders(cached.orders);
      setPagination(cached.pagination);
      setPage(targetPage);
      return;
    }

    const cursor = cursorByPageRef.current.get(`${targetPage}_${statusFilter}`);
    if (targetPage > 1 && !cursor) return;

    try {
      setLoading(true);
      const res = await orderService.getMyOrders({ 
        cursor, 
        limit: PAGE_SIZE, 
        page: targetPage,
        status: statusFilter !== 'ALL' ? statusFilter : undefined 
      });
      const nextOrders = res.orders || [];
      const nextPagination = res.pagination || { nextCursor: null, hasMore: false, limit: PAGE_SIZE };
      setOrders(nextOrders);
      setPagination(nextPagination);
      setPage(targetPage);
      pageCacheRef.current.set(cacheKey, { orders: nextOrders, pagination: nextPagination });

      if (nextPagination.nextCursor) {
        cursorByPageRef.current.set(`${targetPage + 1}_${statusFilter}`, nextPagination.nextCursor);
      }
      setMaxKnownPage(prev => Math.max(prev, targetPage + (nextPagination.hasMore ? 1 : 0)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Reset pagination when status filter changes
    pageCacheRef.current.clear();
    cursorByPageRef.current.clear();
    cursorByPageRef.current.set(`1_${statusFilter}`, null);
    setMaxKnownPage(1);
    fetchOrders(1);
  }, [statusFilter]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'SUCCESS':
        return 'bg-primary-container text-on-primary-container border-primary text-primary';
      case 'PENDING':
        return 'bg-secondary-container text-on-secondary-container text-secondary border-secondary';
      case 'VALIDATING':
        return 'bg-warning/10 text-warning border-warning/30';
      case 'CANCEL':
        return 'bg-error-container text-on-error-container text-error border-error';
      default:
        return 'bg-surface-container text-on-surface-variant border-outline-variant';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'SUCCESS': return 'Thành công';
      case 'PENDING': return 'Đang thanh toán';
      case 'VALIDATING': return 'Chờ xác thực';
      case 'CANCEL': return 'Đã hủy / Thất bại';
      default: return status;
    }
  };

  if (loading && orders.length === 0) {
    return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner text="Đang tải lịch sử..." /></div>;
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1024px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 pb-6 border-b border-outline-variant gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center border border-primary">
              <History size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">Lịch sử giao dịch</h2>
              <p className="text-sm font-semibold text-outline-variant mt-1">
                Theo dõi và đối soát các giao dịch mua vé của bạn
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-surface-container px-3 py-2 rounded-xl border border-outline-variant">
              <Filter size={18} className="text-outline-variant" />
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-sm font-medium text-on-surface outline-none cursor-pointer"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="SUCCESS">Thành công</option>
                <option value="PENDING">Đang chờ</option>
                <option value="VALIDATING">Chờ xác thực</option>
                <option value="CANCEL">Đã hủy/Thất bại</option>
              </select>
            </div>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-outline-variant rounded-2xl bg-surface">
            <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center text-outline-variant mb-6">
              <Receipt size={32} />
            </div>
            <h3 className="font-sora text-xl font-bold mb-2">Chưa có giao dịch nào</h3>
            <p className="text-on-surface-variant mb-8 text-center">Bạn chưa thực hiện bất kỳ giao dịch mua vé nào trên hệ thống.</p>
            <a href="/" className="px-6 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors">Khám phá sự kiện</a>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map(order => {
              const tx = order.transactions && order.transactions.length > 0 ? order.transactions[0] : null;
              
              return (
                <div key={order.id} className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-md hover:border-primary/50 transition-colors">
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${getStatusColor(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                        <span className="text-xs font-medium text-outline-variant flex items-center gap-1">
                          <Calendar size={14} /> {formatDate(order.createdAt)}
                        </span>
                      </div>
                      
                      <h3 className="font-sora text-xl font-bold text-on-surface mb-4">
                        {order.Concert ? order.Concert.title : 'Đơn hàng mua vé'}
                      </h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-surface-container p-4 rounded-xl border border-outline-variant">
                        <div>
                          <div className="text-outline-variant mb-1 flex items-center gap-1"><Hash size={14} /> Mã đơn hàng</div>
                          <div className="font-mono font-medium text-on-surface">{order.id}</div>
                        </div>
                        <div>
                          <div className="text-outline-variant mb-1 flex items-center gap-1"><Receipt size={14} /> Mã GD Cổng TT (Gateway)</div>
                          <div className="font-mono font-medium text-on-surface">{tx?.gatewayTransactionId || order.paymentRef || 'N/A'}</div>
                        </div>
                        <div>
                          <div className="text-outline-variant mb-1 flex items-center gap-1"><Ticket size={14} /> Số lượng vé</div>
                          <div className="font-medium text-on-surface font-bold text-primary">
                            {order.items?.reduce((sum, item) => sum + item.quantity, 0)} vé
                          </div>
                        </div>
                        <div>
                          <div className="text-outline-variant mb-1 flex items-center gap-1"><AlertCircle size={14} /> Cổng thanh toán</div>
                          <div className="font-medium text-on-surface font-bold">
                            {tx?.gateway || order.paymentMethod || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="md:text-right flex flex-col justify-between pt-2">
                      <div>
                        <div className="text-xs font-bold text-outline-variant uppercase tracking-wider mb-1">Tổng tiền</div>
                        <div className="font-sora text-2xl font-extrabold text-secondary">
                          {Number(order.totalAmount).toLocaleString('vi-VN')}đ
                        </div>
                      </div>
                      
                      {order.status === 'SUCCESS' ? (
                        <a 
                          href="/my-tickets"
                          className="mt-4 md:mt-0 inline-block text-center px-6 py-2.5 bg-primary text-on-primary font-bold rounded-xl hover:shadow-[0_0_15px_rgba(157,0,255,0.4)] transition-all"
                        >
                          Xem vé ngay
                        </a>
                      ) : order.status === 'PENDING' ? (
                        <a 
                          href={`/orders/pending/${order.id}`}
                          className="mt-4 md:mt-0 inline-block text-center px-6 py-2.5 bg-secondary text-on-secondary font-bold rounded-xl hover:shadow-[0_0_15px_rgba(33,150,243,0.4)] transition-all"
                        >
                          Thanh toán tiếp
                        </a>
                      ) : (
                        <a 
                          href={`/orders/pending/${order.id}`}
                          className="mt-4 md:mt-0 inline-block text-center px-6 py-2.5 border border-outline-variant text-on-surface font-bold rounded-xl hover:bg-surface-container transition-all"
                        >
                          Xem chi tiết
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            
            <Pagination
              page={page}
              totalPages={maxKnownPage}
              hasPrevious={page > 1}
              hasNext={page < maxKnownPage || pagination.hasMore}
              onPageChange={fetchOrders}
              disabled={loading}
            />
          </div>
        )}
      </div>
    </div>
  );
}
