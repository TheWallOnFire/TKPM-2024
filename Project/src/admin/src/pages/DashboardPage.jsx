import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { Activity, Banknote, CalendarPlus, Eye, Radio, Ticket, TrendingUp } from 'lucide-react';
import adminService from '../services/adminService';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LoadingSpinner } from '../components/LoadingSpinner/LoadingSpinner';
import { formatCurrency } from '../utils/formatCurrency';
import { getUserDisplayName } from '../utils/user';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminService.getStats()
      .then((statsData) => {
        setStats(statsData);
        setEvents((statsData.events || []).slice(0, 5));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center"><LoadingSpinner text={t('common.loading')} /></div>;
  }

  if (!stats) {
    return <div className="text-center text-error p-8">{t('common.noData')}</div>;
  }

  const revenueSeries = stats.revenueByMonth?.length ? stats.revenueByMonth : [{ month: '-', revenue: 0, orderCount: 0 }];

  const chartData = {
    labels: revenueSeries.map(item => item.month),
    datasets: [{
      data: revenueSeries.map(item => item.revenue),
      backgroundColor: 'rgba(0, 219, 233, 0.7)',
      borderRadius: 10,
      barThickness: 28,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: ctx => formatCurrency(ctx.parsed.y) },
        backgroundColor: '#1f1f22',
        borderColor: '#4e4356',
        borderWidth: 1,
        displayColors: false,
      },
    },
    scales: {
      y: {
        ticks: { display: false },
        grid: { color: 'rgba(154, 140, 162, 0.14)' },
        border: { display: false },
      },
      x: {
        ticks: { color: '#d1c1d9', font: { weight: 700 } },
        grid: { display: false },
        border: { display: false },
      },
    },
  };

  const kpis = [
    {
      label: t('admin.kpi.revenue'),
      value: formatCurrency(stats.totalRevenue),
      icon: Banknote,
      meta: formatCurrency(stats.avgDailyRevenue || 0),
      color: 'text-tertiary',
      bar: 'bg-tertiary',
    },
    {
      label: t('admin.kpi.tickets'),
      value: stats.totalTicketsSold.toLocaleString(),
      icon: Ticket,
      meta: `${(stats.periodOrders || 0).toLocaleString()} orders`,
      color: 'text-secondary',
      bar: 'bg-secondary',
    },
    {
      label: t('admin.kpi.pageViews'),
      value: (stats.pageViews || 0).toLocaleString(),
      icon: TrendingUp,
      meta: `${(stats.conversionRate || 0).toFixed(1)}% conversion`,
      color: 'text-primary',
      bar: 'bg-primary',
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 relative">
      {/* Decorative background blobs */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-primary/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
      <div className="absolute top-40 right-20 w-80 h-80 bg-tertiary/10 rounded-full blur-[100px] -z-10 pointer-events-none" />

      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between relative z-10">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-tertiary/40 bg-tertiary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-tertiary shadow-[0_0_15px_rgba(var(--color-tertiary-rgb),0.2)]">
            <Radio size={14} className="animate-pulse" />
            {t('admin.live')}
          </div>
          <h1 className="font-sora text-5xl font-extrabold text-on-surface tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-on-surface to-on-surface-variant">
            {t('admin.welcome', { name: getUserDisplayName(user).split(' ')[0] || 'Admin' })}
          </h1>
          <p className="mt-3 text-on-surface-variant text-lg font-medium">{t('admin.welcomeSubtitle')}</p>
        </div>

        <button onClick={() => navigate('/admin/concerts/new')} className="group relative inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-secondary px-8 text-sm font-bold text-on-primary shadow-[0_8px_30px_rgba(157,0,255,0.3)] transition-all hover:scale-105 hover:shadow-[0_8px_40px_rgba(157,0,255,0.5)] overflow-hidden">
          <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
          <CalendarPlus size={20} className="relative z-10" />
          <span className="relative z-10">{t('admin.createEvent')}</span>
        </button>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-3 relative z-10">
        {kpis.map((item, index) => (
          <div key={item.label} className="group relative overflow-hidden rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-2xl p-6 shadow-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
               style={{ animationDelay: `${index * 100}ms` }}>
            <div className={`absolute top-0 left-0 w-full h-1 ${item.bar} opacity-70`} />
            <div className={`absolute -right-6 -top-6 w-32 h-32 rounded-full ${item.bar} opacity-5 blur-[40px] group-hover:opacity-10 transition-opacity duration-500`} />
            
            <item.icon className="absolute right-6 top-6 text-outline-variant/30 group-hover:text-outline-variant/50 transition-colors duration-300" size={48} strokeWidth={1.5} />
            <div className="text-xs font-extrabold uppercase tracking-widest text-outline-variant relative z-10">{item.label}</div>
            <div className="mt-4 flex items-end gap-3 relative z-10">
              <span className="font-sora text-4xl font-extrabold text-on-surface tracking-tight">{item.value}</span>
              <span className={`mb-1 text-sm font-bold ${item.color} bg-[currentColor]/10 px-2 py-0.5 rounded-md`}>{item.meta}</span>
            </div>
            <div className="mt-6 h-2 rounded-full bg-surface-container-highest overflow-hidden relative z-10">
              <div className={`h-full rounded-full ${item.bar} shadow-[0_0_10px_currentColor]`} style={{ width: '66%' }} />
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-2xl p-6 shadow-2xl relative z-10 transition-all hover:bg-surface/50">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="font-sora text-2xl font-bold text-on-surface flex items-center gap-2">
            <TrendingUp className="text-primary" /> {t('admin.salesOverTime')}
          </h2>
          <div className="rounded-xl bg-surface-container/50 backdrop-blur-md p-1.5 text-xs font-bold border border-outline-variant/30 flex gap-1">
            <button className="rounded-lg bg-primary/20 text-primary px-5 py-2.5 shadow-sm border border-primary/20">{t('admin.last7Days')}</button>
            <button className="px-5 py-2.5 text-on-surface-variant hover:text-on-surface transition-colors">{t('admin.last30Days')}</button>
          </div>
        </div>
        <div className="h-[360px] w-full">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </section>

      <section className="rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-2xl shadow-2xl overflow-hidden relative z-10">
        <div className="flex items-center justify-between border-b border-outline-variant/50 px-8 py-6 bg-surface-container-lowest/50">
          <h2 className="font-sora text-2xl font-bold text-on-surface">{t('admin.myEvents')}</h2>
          <button onClick={() => navigate('/admin/concerts')} className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:text-primary-fixed hover:underline underline-offset-4 transition-all">
            {t('admin.viewAll')} <Eye size={16} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-surface-container-low/30 text-xs uppercase tracking-widest text-outline-variant font-bold">
              <tr>
                <th className="px-8 py-5">{t('admin.eventDetails')}</th>
                <th className="px-8 py-5">{t('admin.salesProgress')}</th>
                <th className="px-8 py-5">{t('admin.table.status')}</th>
                <th className="px-8 py-5 text-right">{t('admin.users.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30">
              {events.map(event => {
                const sold = event.ticketTypes?.reduce((sum, ticketType) => sum + ((ticketType.totalQuantity || 0) - (ticketType.remainingQuantity || 0)), 0) || 0;
                const total = event.ticketTypes?.reduce((sum, ticketType) => sum + (ticketType.totalQuantity || 0), 0) || 1;
                const percent = Math.min(100, Math.round((sold / total) * 100));
                return (
                  <tr key={event.id} className="group hover:bg-surface-container/60 transition-colors duration-200">
                    <td className="px-8 py-5">
                      <div className="font-sora font-bold text-base text-on-surface group-hover:text-primary transition-colors">{event.title}</div>
                      <div className="text-sm text-on-surface-variant mt-1 font-medium flex items-center gap-1.5"><Ticket size={14} className="opacity-50" /> {event.venue}</div>
                    </td>
                    <td className="px-8 py-5">
                      <div className="mb-2 flex justify-between text-xs font-bold text-on-surface-variant">
                        <span>{sold.toLocaleString()} / {total.toLocaleString()}</span>
                        <span className="text-secondary">{percent}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-surface-container-highest overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-tertiary to-secondary shadow-[0_0_10px_rgba(0,219,233,0.5)] transition-all duration-1000 ease-out" style={{ width: `${percent}%` }} />
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <span className="rounded-full border border-tertiary/40 bg-tertiary/10 px-3.5 py-1.5 text-xs font-bold uppercase text-tertiary shadow-[0_0_15px_rgba(var(--color-tertiary-rgb),0.1)]">
                        {event.status}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-right">
                      <button className="inline-flex h-10 items-center gap-2 rounded-xl border border-outline-variant/80 bg-surface/50 px-4 text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-primary/10 transition-all shadow-sm hover:shadow-[0_0_15px_rgba(157,0,255,0.15)]">
                        <Eye size={16} />
                        {t('admin.view')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3 relative z-10 pb-10">
        <div className="rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-xl p-6 shadow-lg flex items-center gap-4 transition-transform hover:-translate-y-1">
          <div className="w-12 h-12 rounded-full bg-tertiary/10 flex items-center justify-center border border-tertiary/20 text-tertiary shadow-[0_0_15px_rgba(var(--color-tertiary-rgb),0.2)]">
            <Activity size={24} />
          </div>
          <div>
            <div className="text-sm font-bold text-on-surface uppercase tracking-wider">{t('admin.systemHealth')}</div>
            <div className="text-sm text-success font-bold mt-0.5 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-success animate-pulse" /> {t('admin.operational')}</div>
          </div>
        </div>
        
        <div className="rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-xl p-6 shadow-lg transition-transform hover:-translate-y-1">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.users')}</div>
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"><TrendingUp size={16} /></div>
          </div>
          <div className="font-sora text-3xl font-bold text-on-surface">{(stats.totalUsers || stats.audienceCount || 0).toLocaleString()}</div>
        </div>

        <div className="rounded-[24px] border border-outline-variant/50 bg-surface/40 backdrop-blur-xl p-6 shadow-lg transition-transform hover:-translate-y-1">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.activeConcerts')}</div>
            <div className="w-8 h-8 rounded-full bg-secondary/10 text-secondary flex items-center justify-center"><CalendarPlus size={16} /></div>
          </div>
          <div className="font-sora text-3xl font-bold text-on-surface">{stats.activeConcerts}</div>
        </div>
      </section>
    </div>
  );
}
