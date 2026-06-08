import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, Calendar, Edit, Eye, EyeOff, MapPin, Plus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import Button from '../../components/Button/Button';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatDate } from '../../utils/formatDate';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'DRAFT', label: 'Nháp' },
  { value: 'PENDING_REVIEW', label: 'Chờ duyệt' },
  { value: 'REJECTED', label: 'Bị từ chối' },
  { value: 'CANCELLED', label: 'Đã hủy' },
  { value: 'PUBLISHED', label: 'Đã đăng' },
  { value: 'ON_SALE', label: 'Đang bán vé' },
  { value: 'ONGOING', label: 'Đang diễn ra' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
];

const STATUS_CLASS = {
  DRAFT: 'bg-surface-container text-on-surface-variant border-outline-variant/50',
  PENDING_REVIEW: 'bg-warning/10 text-warning border-warning/30',
  REJECTED: 'bg-error-container text-error border-error/30',
  CANCELLED: 'bg-error-container text-error border-error/30',
  PUBLISHED: 'bg-primary-container/20 text-primary border-primary/30',
  ON_SALE: 'bg-secondary/10 text-secondary border-secondary/30',
  ONGOING: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  COMPLETED: 'bg-success/10 text-success border-success/30',
};

function getTicketTotals(concert) {
  const ticketTypes = concert.ticketTypes || [];
  const total = Number(concert.totalCapacity || ticketTypes.reduce((sum, ticket) => sum + Number(ticket.totalQuantity || 0), 0));
  const sold = Number(concert.sold ?? ticketTypes.reduce((sum, ticket) => {
    const quantity = Number(ticket.totalQuantity || 0);
    const remaining = ticket.remainingQuantity == null ? quantity : Number(ticket.remainingQuantity || 0);
    return sum + Math.max(0, quantity - remaining);
  }, 0));
  return { total, sold, percent: total > 0 ? Math.min(100, (sold / total) * 100) : 0 };
}

function deriveConcertStatus(concert) {
  if (['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'CANCELLED'].includes(concert.status)) {
    return concert.status;
  }

  const now = new Date();
  const eventDate = concert.eventDate || concert.date ? new Date(concert.eventDate || concert.date) : null;
  const endTime = concert.endTime ? new Date(concert.endTime) : null;
  const fallbackEnd = eventDate ? new Date(eventDate.getTime() + 24 * 60 * 60 * 1000) : null;
  const effectiveEnd = endTime || fallbackEnd;
  const saleStart = concert.saleStartDate ? new Date(concert.saleStartDate) : null;
  const saleEnd = concert.saleEndDate ? new Date(concert.saleEndDate) : null;

  if (effectiveEnd && now > effectiveEnd) return 'COMPLETED';
  if (eventDate && now >= eventDate && (!effectiveEnd || now <= effectiveEnd)) return 'ONGOING';
  if ((!saleStart || now >= saleStart) && (!saleEnd || now <= saleEnd)) return 'ON_SALE';
  return 'PUBLISHED';
}

function isPubliclyVisible(concert) {
  return ['PUBLISHED', 'ON_SALE', 'ONGOING'].includes(deriveConcertStatus(concert));
}

export default function ConcertListPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('eventDate');
  const [sortDir, setSortDir] = useState('asc');
  const search = searchParams.get('search') || '';
  const isAdmin = user?.role === 'ADMIN';

  const loadConcerts = () => {
    setLoading(true);
    adminService.getManagedConcerts()
      .then(data => setConcerts(data.events || []))
      .catch((err) => {
        console.error(err);
        toast.error(t('admin.concert.errorLoad'));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadConcerts();
  }, []);

  const rows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const sorted = concerts
      .map(concert => {
        const tickets = getTicketTotals(concert);
        const derivedStatus = deriveConcertStatus(concert);
        return {
          ...concert,
          derivedStatus,
          visible: isPubliclyVisible(concert),
          tickets,
        };
      })
      .filter(concert => {
        if (normalizedSearch && !`${concert.title} ${concert.venue} ${concert.status}`.toLowerCase().includes(normalizedSearch)) return false;
        if (statusFilter !== 'ALL' && concert.derivedStatus !== statusFilter) return false;
        if (visibilityFilter === 'VISIBLE' && !concert.visible) return false;
        if (visibilityFilter === 'HIDDEN' && concert.visible) return false;
        return true;
      });

    sorted.sort((a, b) => {
      const direction = sortDir === 'desc' ? -1 : 1;
      const valueA = sortBy === 'title'
        ? a.title || ''
        : sortBy === 'status'
          ? a.derivedStatus
          : sortBy === 'tickets'
            ? a.tickets.total
            : sortBy === 'sold'
              ? a.tickets.sold
              : new Date(a.eventDate || a.date || 0).getTime();
      const valueB = sortBy === 'title'
        ? b.title || ''
        : sortBy === 'status'
          ? b.derivedStatus
          : sortBy === 'tickets'
            ? b.tickets.total
            : sortBy === 'sold'
              ? b.tickets.sold
              : new Date(b.eventDate || b.date || 0).getTime();

      if (typeof valueA === 'string') return valueA.localeCompare(valueB) * direction;
      return (valueA - valueB) * direction;
    });

    return sorted;
  }, [concerts, search, statusFilter, visibilityFilter, sortBy, sortDir]);

  const handleApproval = async (concertId, status) => {
    setBusyId(concertId);
    try {
      await adminService.updateConcertApproval(concertId, status);
      toast.success(status === 'REJECTED' ? t('admin.concert.rejectSuccess') : t('admin.concert.statusUpdateSuccess'));
      loadConcerts();
    } catch (err) {
      toast.error(err.message || t('admin.concert.errorStatusUpdate'));
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (concertId, status) => {
    const confirmKey = status === 'CANCELLED' ? 'admin.concert.confirmCancelEvent' : status === 'DRAFT' ? 'admin.concert.confirmHide' : null;
    if (confirmKey && !window.confirm(t(confirmKey))) return;

    setBusyId(concertId);
    try {
      await adminService.updateConcertStatus(concertId, status);
      toast.success(t('admin.concert.statusUpdateSuccess'));
      loadConcerts();
    } catch (err) {
      toast.error(err.message || t('admin.concert.errorStatusUpdate'));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center"><LoadingSpinner text={t('admin.concert.loading')} /></div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-sora text-3xl font-bold text-on-surface">{t('admin.concert.title')}</h2>
          <p className="mt-1 text-sm font-medium text-on-surface-variant">
            {rows.length} / {concerts.length} concert. Trạng thái đang bán vé bao gồm cả còn vé và hết vé.
          </p>
        </div>
        <Link to="/admin/concerts/new">
          <Button className="shadow-lg"><Plus size={18} className="mr-2" /> {t('admin.concert.create')}</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-outline-variant bg-surface p-4 md:grid-cols-4">
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 rounded-lg border border-outline-variant bg-surface-container px-3 text-sm outline-none">
          {STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <select value={visibilityFilter} onChange={(event) => setVisibilityFilter(event.target.value)} className="h-11 rounded-lg border border-outline-variant bg-surface-container px-3 text-sm outline-none">
          <option value="ALL">Tất cả hiện/ẩn</option>
          <option value="VISIBLE">Đang hiện public</option>
          <option value="HIDDEN">Đang ẩn public</option>
        </select>
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="h-11 rounded-lg border border-outline-variant bg-surface-container px-3 text-sm outline-none">
          <option value="eventDate">Sort: ngày diễn</option>
          <option value="title">Sort: tên</option>
          <option value="status">Sort: trạng thái</option>
          <option value="tickets">Sort: tổng vé</option>
          <option value="sold">Sort: vé đã bán</option>
        </select>
        <select value={sortDir} onChange={(event) => setSortDir(event.target.value)} className="h-11 rounded-lg border border-outline-variant bg-surface-container px-3 text-sm outline-none">
          <option value="asc">Tăng dần</option>
          <option value="desc">Giảm dần</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-outline-variant">{t('admin.concert.info')}</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-outline-variant">{t('admin.concert.status')}</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-outline-variant">Hiện/ẩn</th>
                <th className="px-6 py-4 text-center text-xs font-bold uppercase tracking-wider text-outline-variant">{t('admin.concert.ticketStatus')}</th>
                <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-outline-variant">{t('admin.concert.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/50">
              {rows.map(concert => (
                <tr key={concert.id} className="transition-colors hover:bg-surface-container/30">
                  <td className="px-6 py-4">
                    <div className="mb-1 font-sora text-base font-bold text-on-surface">{concert.title}</div>
                    <div className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                      <span className="flex items-center gap-1"><Calendar size={12} /> {formatDate(concert.eventDate || concert.date)}</span>
                      <span className="flex items-center gap-1"><MapPin size={12} /> {concert.venue || 'Chưa có địa điểm'}</span>
                      <span className="flex items-center gap-1 text-primary"><Users size={12} /> {concert.creator?.fullName || concert.organizer || 'TicketBox'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-widest ${STATUS_CLASS[concert.derivedStatus] || STATUS_CLASS.DRAFT}`}>
                      {STATUS_OPTIONS.find(option => option.value === concert.derivedStatus)?.label || concert.derivedStatus}
                    </span>
                    {concert.derivedStatus !== concert.status && (
                      <div className="mt-1 text-[11px] text-outline-variant">DB: {concert.status}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-bold ${concert.visible ? 'bg-success/10 text-success' : 'bg-surface-container text-on-surface-variant'}`}>
                      {concert.visible ? 'Đang hiện' : 'Đang ẩn'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex flex-col items-center">
                      <span className="text-sm font-bold text-on-surface">{concert.tickets.sold.toLocaleString()} / {concert.tickets.total.toLocaleString()}</span>
                      <div className="mt-2 h-1.5 w-full max-w-[120px] overflow-hidden rounded-full bg-[#2C2C31]">
                        <div
                          className={`h-full rounded-full ${concert.tickets.percent >= 100 ? 'bg-error' : concert.tickets.percent > 80 ? 'bg-warning' : 'bg-success'}`}
                          style={{ width: `${concert.tickets.percent}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      <Link to={`/admin/concerts/${concert.id}/edit`}>
                        <button className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container text-on-surface-variant transition-colors hover:bg-secondary/10 hover:text-secondary" title={t('admin.concert.edit')}>
                          <Edit size={16} />
                        </button>
                      </Link>
                      {isAdmin && concert.status === 'PENDING_REVIEW' && (
                        <>
                          <button type="button" disabled={busyId === concert.id} onClick={() => handleApproval(concert.id, 'PUBLISHED')} className="h-8 rounded-lg border border-success/20 bg-success/10 px-3 text-xs font-bold text-success hover:bg-success/20 disabled:opacity-60">
                            {t('admin.concert.publish')}
                          </button>
                          <button type="button" disabled={busyId === concert.id} onClick={() => handleApproval(concert.id, 'REJECTED')} className="h-8 rounded-lg border border-error/20 bg-error-container px-3 text-xs font-bold text-error hover:bg-error-container/70 disabled:opacity-60">
                            {t('admin.concert.reject')}
                          </button>
                        </>
                      )}
                      {isAdmin && !concert.visible && !['CANCELLED', 'PENDING_REVIEW'].includes(concert.status) && (
                        <button type="button" disabled={busyId === concert.id} onClick={() => handleStatusChange(concert.id, 'PUBLISHED')} className="flex h-8 w-8 items-center justify-center rounded-lg border border-success/20 bg-success/10 text-success hover:bg-success/20 disabled:opacity-60" title={t('admin.concert.publish')}>
                          <Eye size={16} />
                        </button>
                      )}
                      {isAdmin && concert.visible && (
                        <button type="button" disabled={busyId === concert.id} onClick={() => handleStatusChange(concert.id, 'DRAFT')} className="flex h-8 w-8 items-center justify-center rounded-lg border border-warning/20 bg-warning/10 text-warning hover:bg-warning/20 disabled:opacity-60" title={t('admin.concert.hide')}>
                          <EyeOff size={16} />
                        </button>
                      )}
                      {isAdmin && concert.status !== 'CANCELLED' && (
                        <button type="button" disabled={busyId === concert.id} onClick={() => handleStatusChange(concert.id, 'CANCELLED')} className="flex h-8 w-8 items-center justify-center rounded-lg border border-error/20 bg-error-container text-error hover:bg-error-container/70 disabled:opacity-60" title={t('admin.concert.cancelEvent')}>
                          <Ban size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td className="px-6 py-10 text-center text-sm text-on-surface-variant" colSpan={5}>Không có concert phù hợp bộ lọc.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
