import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { Activity, Banknote, CalendarPlus, Eye, Radio, Ticket, TrendingUp } from 'lucide-react';
import adminService from '../../services/adminService';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatCurrency } from '../../utils/formatCurrency';
import { getUserDisplayName } from '../../utils/user';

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
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-tertiary/30 bg-tertiary/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-tertiary">
            <Radio size={14} />
            {t('admin.live')}
          </div>
          <h1 className="font-sora text-4xl font-extrabold text-on-surface">
            {t('admin.welcome', { name: getUserDisplayName(user).split(' ')[0] || 'Admin' })}
          </h1>
          <p className="mt-2 text-on-surface-variant">{t('admin.welcomeSubtitle')}</p>
        </div>

        <button onClick={() => navigate('/admin/concerts/new')} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container px-5 text-sm font-bold text-white shadow-[0_0_24px_rgba(157,0,255,0.25)]">
          <CalendarPlus size={18} />
          {t('admin.createEvent')}
        </button>
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {kpis.map(item => (
          <div key={item.label} className="relative overflow-hidden rounded-2xl border border-outline-variant bg-surface p-6 shadow-xl">
            <item.icon className="absolute right-6 top-6 text-outline-variant/20" size={48} />
            <div className="text-xs font-extrabold uppercase tracking-widest text-outline-variant">{item.label}</div>
            <div className="mt-3 flex items-end gap-3">
              <span className="font-sora text-3xl font-extrabold text-on-surface">{item.value}</span>
              <span className={`mb-1 text-xs font-bold ${item.color}`}>{item.meta}</span>
            </div>
            <div className="mt-5 h-1.5 rounded-full bg-surface-container-high">
              <div className={`h-full w-2/3 rounded-full ${item.bar}`} />
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-outline-variant bg-surface p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-sora text-xl font-bold text-on-surface">{t('admin.salesOverTime')}</h2>
          <div className="rounded-xl bg-surface-container p-1 text-xs font-bold">
            <button className="rounded-lg bg-primary px-4 py-2 text-on-primary">{t('admin.last7Days')}</button>
            <button className="px-4 py-2 text-on-surface-variant">{t('admin.last30Days')}</button>
          </div>
        </div>
        <div className="h-[320px]">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </section>

      <section className="rounded-2xl border border-outline-variant bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-outline-variant px-6 py-5">
          <h2 className="font-sora text-xl font-bold text-on-surface">{t('admin.myEvents')}</h2>
          <button onClick={() => navigate('/admin/concerts')} className="inline-flex items-center gap-2 text-sm font-bold text-primary">
            {t('admin.viewAll')}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-surface-container/70 text-xs uppercase tracking-widest text-outline-variant">
              <tr>
                <th className="px-6 py-4">{t('admin.eventDetails')}</th>
                <th className="px-6 py-4">{t('admin.salesProgress')}</th>
                <th className="px-6 py-4">{t('admin.table.status')}</th>
                <th className="px-6 py-4 text-right">{t('admin.users.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/60">
              {events.map(event => {
                const sold = event.ticketTypes?.reduce((sum, ticketType) => sum + ((ticketType.totalQuantity || 0) - (ticketType.remainingQuantity || 0)), 0) || 0;
                const total = event.ticketTypes?.reduce((sum, ticketType) => sum + (ticketType.totalQuantity || 0), 0) || 1;
                const percent = Math.min(100, Math.round((sold / total) * 100));
                return (
                  <tr key={event.id} className="hover:bg-surface-container/40">
                    <td className="px-6 py-4">
                      <div className="font-bold text-on-surface">{event.title}</div>
                      <div className="text-xs text-on-surface-variant">{event.venue}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="mb-2 flex justify-between text-xs font-bold text-on-surface-variant">
                        <span>{sold.toLocaleString()} / {total.toLocaleString()}</span>
                        <span>{percent}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-container-high">
                        <div className="h-full rounded-full bg-gradient-to-r from-tertiary to-secondary" style={{ width: `${percent}%` }} />
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-full border border-tertiary/30 bg-tertiary/10 px-3 py-1 text-xs font-bold uppercase text-tertiary">
                        {event.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="inline-flex h-9 items-center gap-2 rounded-lg border border-outline-variant px-3 text-sm font-bold text-on-surface hover:border-primary hover:text-primary">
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

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-outline-variant bg-surface p-5">
          <div className="flex items-center gap-3">
            <Activity className="text-tertiary" />
            <div>
              <div className="text-sm font-bold text-on-surface">{t('admin.systemHealth')}</div>
              <div className="text-xs text-success">{t('admin.operational')}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface p-5">
          <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.users')}</div>
          <div className="mt-2 font-sora text-2xl font-bold text-on-surface">{(stats.totalUsers || stats.audienceCount || 0).toLocaleString()}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface p-5">
          <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.activeConcerts')}</div>
          <div className="mt-2 font-sora text-2xl font-bold text-on-surface">{stats.activeConcerts}</div>
        </div>
      </section>
    </div>
  );
}
