import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bolt, CheckCircle, Download, History, Keyboard, QrCode, Radio, RefreshCw, ScanLine, TicketCheck, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import Button from '../../components/Button/Button';
import { getUserDisplayName } from '../../utils/user';
import checkinService from '../../services/checkinService';

function getDeviceId() {
  const key = 'ticketbox_checker_device_id';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = `checker-web-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`;
  localStorage.setItem(key, id);
  return id;
}

function normalizeScan(scan) {
  return {
    id: scan.code || scan.id,
    type: scan.label || scan.type || 'Ticket',
    time: scan.checkedAt ? new Date(scan.checkedAt).toLocaleTimeString() : '',
    status: scan.status || 'SUCCESS',
  };
}

export default function CheckinPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [stats, setStats] = useState(null);
  const [ticketCode, setTicketCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [lastScanned, setLastScanned] = useState(null);
  const [recentScans, setRecentScans] = useState([]);

  const displayName = getUserDisplayName(user);

  const selectedEvent = events.find(event => event.id === selectedEventId);

  const loadCheckinData = async (eventId = selectedEventId) => {
    if (!eventId) return;
    try {
      const [statsRes, scans] = await Promise.all([
        checkinService.getStats(eventId),
        checkinService.getRecentScans(eventId),
      ]);
      setStats(statsRes);
      setRecentScans(scans.map(normalizeScan));
    } catch (err) {
      toast.error(err.message || t('checker.invalid'));
    }
  };

  useEffect(() => {
    let mounted = true;
    checkinService.getEvents()
      .then(data => {
        if (!mounted) return;
        setEvents(data);
        const firstEvent = data[0]?.id || '';
        setSelectedEventId(firstEvent);
        return firstEvent ? loadCheckinData(firstEvent) : null;
      })
      .catch(err => toast.error(err.message || t('checker.invalid')))
      .finally(() => {
        if (mounted) setPageLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (selectedEventId) loadCheckinData(selectedEventId);
  }, [selectedEventId]);

  const summary = useMemo(() => {
    const totalValid = (stats?.tickets?.checkedIn || 0) + (stats?.guests?.checkedIn || 0);
    const invalidOrDuplicate = recentScans.filter(scan => scan.status !== 'SUCCESS').length;
    return { valid: totalValid, invalid: invalidOrDuplicate };
  }, [recentScans, stats]);

  const handleScan = async (event) => {
    event.preventDefault();
    const code = ticketCode.trim();
    if (!code || !selectedEventId) return;

    setLoading(true);
    try {
      const result = await checkinService.verify({
        qrCode: code,
        deviceId: getDeviceId(),
      });
      const scan = {
        id: result.ticket?.qrCode || code,
        type: result.ticket?.zone || result.ticket?.zoneId || selectedEvent?.title || 'Ticket',
        time: t('checker.justNow'),
        status: 'SUCCESS',
      };
      setLastScanned(scan);
      setRecentScans(prev => [scan, ...prev].slice(0, 10));
      setTicketCode('');
      toast.success(result.message || t('checker.success'));
      await loadCheckinData(selectedEventId);
    } catch (err) {
      const status = err.status === 409 ? 'DUPLICATE' : 'ERROR';
      const scan = {
        id: code,
        type: err.data?.error || err.message || t('checker.invalid'),
        time: t('checker.justNow'),
        status,
      };
      setLastScanned(scan);
      setRecentScans(prev => [scan, ...prev].slice(0, 10));
      toast.error(status === 'DUPLICATE' ? t('checker.duplicate') : (err.data?.error || err.message || t('checker.invalid')));
    } finally {
      setLoading(false);
    }
  };

  const downloadOfflineBundle = async () => {
    if (!selectedEventId) return;
    try {
      const bundle = await checkinService.getOfflineBundle(selectedEventId);
      localStorage.setItem(`ticketbox_offline_bundle_${selectedEventId}`, JSON.stringify(bundle));
      toast.success('Offline bundle saved');
    } catch (err) {
      toast.error(err.message || 'Cannot load offline bundle');
    }
  };

  const statusStyles = {
    SUCCESS: {
      icon: CheckCircle,
      badge: 'bg-success/15 text-success',
      label: t('checker.statusSuccess'),
    },
    DUPLICATE: {
      icon: XCircle,
      badge: 'bg-error/15 text-error',
      label: t('checker.statusDuplicate'),
    },
    ERROR: {
      icon: AlertTriangle,
      badge: 'bg-error/15 text-error',
      label: t('checker.statusError'),
    },
  };

  if (pageLoading) {
    return <div className="min-h-screen bg-background px-4 py-10 text-on-surface">{t('common.loading')}</div>;
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-on-surface sm:px-6 lg:px-[64px]">
      <div className="mx-auto max-w-[1280px] space-y-8">
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-tertiary/30 bg-tertiary/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-tertiary">
              <Radio size={14} />
              {t('checker.liveGate')}
            </div>
            <h1 className="font-sora text-4xl font-extrabold text-on-surface">{t('checker.title')}</h1>
            <p className="mt-2 text-on-surface-variant">
              {t('checker.staff')}: <span className="font-bold text-secondary">{displayName}</span>
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-[280px_auto_auto]">
            <select
              value={selectedEventId}
              onChange={event => setSelectedEventId(event.target.value)}
              className="h-12 rounded-xl border border-outline-variant bg-surface-container px-4 text-sm font-bold text-on-surface outline-none focus:border-tertiary"
            >
              {events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}
            </select>
            <Button variant="outline" onClick={() => loadCheckinData(selectedEventId)}>
              <RefreshCw size={17} className="mr-2" />
              Refresh
            </Button>
            <Button variant="outline" onClick={downloadOfflineBundle}>
              <Download size={17} className="mr-2" />
              Offline
            </Button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-outline-variant bg-surface p-6 shadow-2xl">
              <div className="absolute inset-x-8 top-10 h-px bg-gradient-to-r from-transparent via-tertiary to-transparent" />
              <div className="grid min-h-[340px] place-items-center rounded-2xl border border-outline-variant bg-surface-container-lowest p-8">
                <div className="relative grid h-[220px] w-full max-w-[360px] place-items-center">
                  <div className="absolute left-0 top-0 h-16 w-16 border-l-4 border-t-4 border-tertiary" />
                  <div className="absolute right-0 top-0 h-16 w-16 border-r-4 border-t-4 border-tertiary" />
                  <div className="absolute bottom-0 left-0 h-16 w-16 border-b-4 border-l-4 border-tertiary" />
                  <div className="absolute bottom-0 right-0 h-16 w-16 border-b-4 border-r-4 border-tertiary" />
                  <div className="grid h-36 w-36 place-items-center rounded-3xl border border-dashed border-tertiary/60 bg-tertiary/10 text-tertiary">
                    <ScanLine size={58} />
                  </div>
                </div>
                <p className="mt-6 max-w-md text-center text-sm font-medium text-on-surface-variant">
                  {selectedEvent?.title || t('checker.scanHint')}
                </p>
              </div>
            </div>

            <form onSubmit={handleScan} className="rounded-3xl border border-outline-variant bg-surface p-5 shadow-xl">
              <label className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-outline-variant">
                <Keyboard size={16} />
                {t('checker.manualEntry')}
              </label>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_180px]">
                <input
                  value={ticketCode}
                  onChange={event => setTicketCode(event.target.value)}
                  placeholder="TBOX-ATSH-001-CAT1-A12-2025"
                  className="h-14 rounded-xl border border-outline-variant bg-surface-container px-4 font-mono text-sm text-on-surface outline-none transition-colors focus:border-tertiary"
                />
                <Button type="submit" fullWidth loading={loading} disabled={!ticketCode.trim() || !selectedEventId} className="h-14 bg-gradient-to-r from-tertiary-container to-tertiary text-on-tertiary">
                  <Bolt size={18} className="mr-2" />
                  {t('checker.validate')}
                </Button>
              </div>
            </form>
          </div>

          <aside className="space-y-6">
            <div className="rounded-2xl border border-outline-variant bg-surface p-5 text-center shadow-xl">
              <QrCode className="mx-auto mb-3 text-outline-variant" size={28} />
              <div className="font-sora text-xl font-extrabold uppercase tracking-wide text-on-surface">
                {lastScanned ? lastScanned.id : t('checker.waiting')}
              </div>
              {lastScanned && (
                <div className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase ${statusStyles[lastScanned.status].badge}`}>
                  {statusStyles[lastScanned.status].label}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl">
                <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('checker.totalValid')}</div>
                <div className="mt-3 font-sora text-4xl font-extrabold text-tertiary">{summary.valid.toLocaleString()}</div>
              </div>
              <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl">
                <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('checker.invalidDupe')}</div>
                <div className="mt-3 font-sora text-4xl font-extrabold text-secondary">{summary.invalid.toLocaleString()}</div>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
                <div className="flex items-center gap-2 font-sora font-bold text-on-surface">
                  <History size={18} className="text-primary" />
                  {t('checker.recentScans')}
                </div>
                <div className="text-xs font-bold text-outline-variant">{t('checker.lastActivities')}</div>
              </div>
              <div className="divide-y divide-outline-variant/60">
                {recentScans.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-on-surface-variant">{t('common.noData')}</div>
                ) : recentScans.map(scan => {
                  const style = statusStyles[scan.status] || statusStyles.ERROR;
                  const Icon = style.icon;
                  return (
                    <div key={`${scan.id}-${scan.time}`} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-container/40">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-full ${style.badge}`}>
                        <Icon size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-on-surface">ID: {scan.id}</div>
                        <div className="truncate text-xs text-on-surface-variant">{scan.type} - {scan.time}</div>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-extrabold uppercase ${style.badge}`}>
                        {style.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <button onClick={() => loadCheckinData(selectedEventId)} className="w-full border-t border-outline-variant px-5 py-4 text-sm font-extrabold uppercase tracking-widest text-tertiary hover:bg-tertiary/10">
                {t('checker.viewHistory')}
              </button>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-surface p-5">
              <div className="flex items-center gap-3">
                <TicketCheck className="text-tertiary" />
                <div>
                  <div className="text-sm font-bold text-on-surface">{t('checker.offlineReady')}</div>
                  <div className="text-xs text-on-surface-variant">{t('checker.offlineHint')}</div>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}
