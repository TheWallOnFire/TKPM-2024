import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import adminService from '../../services/adminService';
import Button from '../../components/Button/Button';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatDate } from '../../utils/formatDate';
import { Plus, Edit, MapPin, Calendar, Users, Eye, EyeOff, Ban } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function ConcertListPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);
  const [statusActionId, setStatusActionId] = useState(null);
  const search = searchParams.get('search') || '';
  const isAdmin = user?.role === 'ADMIN';

  const [concertFilter, setConcertFilter] = useState('ALL');

  const isOngoing = (concert) => {
    const now = new Date();
    const eventDate = new Date(concert.eventDate || concert.date);
    return eventDate.toDateString() === now.toDateString();
  };

  const loadConcerts = () => {
    setLoading(true);
    adminService.getManagedConcerts()
      .then(d => {
        let rows = d.events || [];
        if (concertFilter === 'ONGOING') {
          rows = rows.filter(isOngoing);
        } else if (concertFilter === 'ON_SALE') {
          rows = rows.filter(c => c.status === 'ON_SALE');
        }
        const normalizedSearch = search.trim().toLowerCase();
        setConcerts(normalizedSearch
          ? rows.filter(c => `${c.title} ${c.venue} ${c.status}`.toLowerCase().includes(normalizedSearch))
          : rows);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadConcerts();
  }, [search, concertFilter]);

  const handleApproval = async (concertId, status) => {
    setApprovingId(concertId);
    try {
      await adminService.updateConcertApproval(concertId, status);
      toast.success(status === 'REJECTED' ? t('admin.concert.rejectSuccess') : t('admin.concert.statusUpdateSuccess'));
      loadConcerts();
    } catch (err) {
      toast.error(err.message || t('admin.concert.errorStatusUpdate'));
    } finally {
      setApprovingId(null);
    }
  };

  const handleStatusChange = async (concertId, status) => {
    const confirmKey = status === 'CANCELLED' ? 'admin.concert.confirmCancelEvent' : status === 'DRAFT' ? 'admin.concert.confirmHide' : null;
    if (confirmKey && !window.confirm(t(confirmKey))) return;

    setStatusActionId(concertId);
    try {
      await adminService.updateConcertStatus(concertId, status);
      toast.success(t('admin.concert.statusUpdateSuccess'));
      loadConcerts();
    } catch (err) {
      toast.error(err.message || t('admin.concert.errorStatusUpdate'));
    } finally {
      setStatusActionId(null);
    }
  };

  const statusLabel = {
    DRAFT:t('admin.status.draft'),
    PENDING_REVIEW: t('admin.status.pendingReview'),
    APPROVED: t('admin.status.approved'),
    REJECTED: t('admin.status.rejected'),
    PUBLISHED:t('admin.status.published'),
    ON_SALE:t('admin.status.onSale'),
    SOLD_OUT:t('admin.status.soldOut'),
    COMPLETED:t('admin.status.completed'),
    CANCELLED:t('admin.status.cancelled')
  };
  const statusCls = { 
    DRAFT: 'bg-surface-container text-on-surface-variant border-outline-variant/30', 
    PENDING_REVIEW: 'bg-warning/10 text-warning border-warning/20',
    APPROVED: 'bg-secondary/10 text-secondary border-secondary/20',
    REJECTED: 'bg-error-container text-error border-error/20',
    PUBLISHED: 'bg-primary-container text-on-primary-container border-primary text-primary border-primary/20', 
    ON_SALE: 'bg-secondary/10 text-secondary border-secondary/20', 
    SOLD_OUT: 'bg-error-container text-on-error-container text-error border-error/20', 
    COMPLETED: 'bg-success/10 text-success border-success/20', 
    CANCELLED: 'bg-error-container text-on-error-container text-error border-error/20' 
  };

  if (loading) return <div className="min-h-[50vh] flex items-center justify-center"><LoadingSpinner text={t('admin.concert.loading')} /></div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sora text-3xl font-bold text-on-surface">{t('admin.concert.title')}</h2>
          <p className="text-on-surface-variant font-medium mt-1">{t('admin.concert.totalCount', { count: concerts.length })}</p>
        </div>
        <Link to="/admin/concerts/new">
          <Button className="shadow-lg"><Plus size={18} className="mr-2" /> {t('admin.concert.create')}</Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 items-center rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm">
        <span className="text-sm font-semibold text-on-surface-variant">Filter:</span>
        {['ALL', 'ONGOING', 'ON_SALE'].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setConcertFilter(value)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${concertFilter === value ? 'bg-primary text-primary-text' : 'bg-surface-container text-on-surface hover:bg-primary/10'}`}
          >
            {value === 'ALL' ? 'Tất cả' : value === 'ONGOING' ? 'Đang diễn ra' : 'Đang bán vé'}
          </button>
        ))}
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-surface-container border-b border-outline-variant">
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.concert.info')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.concert.status')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider text-center">{t('admin.concert.ticketStatus')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider text-right">{t('admin.concert.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2C31]/50">
              {concerts.map(c => {
                const ticketTypes = c.ticketTypes || [];
                const total = Number(c.totalCapacity || ticketTypes.reduce((s, t) => s + Number(t.totalQuantity || 0), 0));
                const sold = Number(c.sold ?? ticketTypes.reduce((s, t) => {
                  const quantity = Number(t.totalQuantity || 0);
                  const remaining = t.remainingQuantity == null ? quantity : Number(t.remainingQuantity || 0);
                  return s + Math.max(0, quantity - remaining);
                }, 0));
                const percentSold = total > 0 ? Math.min(100, (sold / total) * 100) : 0;
                
                return (
                  <tr key={c.id} className="hover:bg-surface-container/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-sora font-bold text-on-surface text-base mb-1">{c.title}</div>
                        {isOngoing(c) && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">Đang diễn ra</span>
                        )}
                        {c.status === 'ON_SALE' && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/20">Đang bán vé</span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                        <span className="flex items-center gap-1"><Calendar size={12} /> {formatDate(c.eventDate || c.date)}</span>
                        <span className="flex items-center gap-1"><MapPin size={12} /> {c.venue}</span>
                        <span className="flex items-center gap-1 text-primary"><Users size={12} /> {c.creator?.fullName || c.organizer || 'TicketBox'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest border ${statusCls[c.status]}`}>
                        {statusLabel[c.status]}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex flex-col items-center">
                        <span className="font-bold text-sm text-on-surface">{sold.toLocaleString()} / {total.toLocaleString()}</span>
                        <div className="w-full max-w-[120px] h-1.5 bg-[#2C2C31] rounded-full mt-2 overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${percentSold >= 100 ? 'bg-error' : percentSold > 80 ? 'bg-warning' : 'bg-success'}`} 
                            style={{ width: `${percentSold}%` }} 
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-2">
                        <Link to={`/admin/concerts/${c.id}/edit`}>
                          <button className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-secondary hover:bg-secondary/10 transition-colors border border-transparent hover:border-secondary/20" title={t('admin.concert.edit')}>
                            <Edit size={16} />
                          </button>
                        </Link>
                        {isAdmin && c.status === 'PENDING_REVIEW' && (
                          <>
                            <button
                              type="button"
                              disabled={approvingId === c.id}
                              onClick={() => handleApproval(c.id, 'PUBLISHED')}
                              className="px-3 h-8 rounded-lg bg-success/10 text-success text-xs font-bold border border-success/20 hover:bg-success/20 disabled:opacity-60"
                            >
                              {t('admin.concert.publish')}
                            </button>
                            <button
                              type="button"
                              disabled={approvingId === c.id}
                              onClick={() => handleApproval(c.id, 'REJECTED')}
                              className="px-3 h-8 rounded-lg bg-error-container text-error text-xs font-bold border border-error/20 hover:bg-error-container/70 disabled:opacity-60"
                            >
                              {t('admin.concert.reject')}
                            </button>
                          </>
                        )}
                        {isAdmin && c.status !== 'PUBLISHED' && c.status !== 'CANCELLED' && c.status !== 'PENDING_REVIEW' && (
                          <button
                            type="button"
                            disabled={statusActionId === c.id}
                            onClick={() => handleStatusChange(c.id, 'PUBLISHED')}
                            className="w-8 h-8 rounded-lg bg-success/10 text-success border border-success/20 flex items-center justify-center hover:bg-success/20 disabled:opacity-60"
                            title={t('admin.concert.publish')}
                          >
                            <Eye size={16} />
                          </button>
                        )}
                        {isAdmin && c.status === 'PUBLISHED' && (
                          <button
                            type="button"
                            disabled={statusActionId === c.id}
                            onClick={() => handleStatusChange(c.id, 'DRAFT')}
                            className="w-8 h-8 rounded-lg bg-warning/10 text-warning border border-warning/20 flex items-center justify-center hover:bg-warning/20 disabled:opacity-60"
                            title={t('admin.concert.hide')}
                          >
                            <EyeOff size={16} />
                          </button>
                        )}
                        {isAdmin && c.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            disabled={statusActionId === c.id}
                            onClick={() => handleStatusChange(c.id, 'CANCELLED')}
                            className="w-8 h-8 rounded-lg bg-error-container text-error border border-error/20 flex items-center justify-center hover:bg-error-container/70 disabled:opacity-60"
                            title={t('admin.concert.cancelEvent')}
                          >
                            <Ban size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
