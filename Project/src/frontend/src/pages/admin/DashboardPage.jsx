import { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatCurrency } from '../../utils/formatCurrency';
import { TrendingUp, Ticket, Music, Calendar, ArrowUpRight, ArrowDownRight, DollarSign } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function DashboardPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminService.getStats().then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="min-h-[50vh] flex items-center justify-center"><LoadingSpinner text={t('common.loading')} /></div>;
  if (!stats) return <div className="text-center text-error p-8">{t('common.noData')}</div>;

  const chartData = {
    labels: stats.revenueByMonth.map(r => r.month),
    datasets: [{
      label: 'Doanh thu (VND)',
      data: stats.revenueByMonth.map(r => r.revenue),
      backgroundColor: 'rgba(157, 0, 255, 0.6)',
      borderColor: '#9d00ff',
      borderWidth: 2,
      borderRadius: 8,
      hoverBackgroundColor: 'rgba(157, 0, 255, 0.8)',
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) },
        backgroundColor: '#121214',
        titleColor: '#e2e2e5',
        bodyColor: '#e2e2e5',
        borderColor: '#2C2C31',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
      },
    },
    scales: {
      y: {
        ticks: { callback: v => `${(v / 1000000).toFixed(0)}M`, color: '#8a8a93', font: { family: 'Inter' } },
        grid: { color: '#2C2C31', drawBorder: false },
        border: { display: false }
      },
      x: { 
        ticks: { color: '#8a8a93', font: { family: 'Inter' } }, 
        grid: { display: false },
        border: { display: false }
      },
    },
  };

  const kpis = [
    { label: 'Tổng doanh thu', value: formatCurrency(stats.totalRevenue), icon: DollarSign, color: 'text-primary', bg: 'bg-primary-container text-on-primary-container border-primary', border: 'border-primary/20', change: '+12%', isPositive: true },
    { label: 'Vé đã bán', value: stats.totalTicketsSold.toLocaleString(), icon: Ticket, color: 'text-secondary', bg: 'bg-secondary/10', border: 'border-secondary/20', change: '+8%', isPositive: true },
    { label: 'Concert đang bán', value: stats.activeConcerts, icon: Music, color: 'text-tertiary', bg: 'bg-tertiary/10', border: 'border-tertiary/20', change: '' },
    { label: 'Sự kiện sắp tới', value: stats.upcomingEvents, icon: Calendar, color: 'text-success', bg: 'bg-success/10', border: 'border-success/20', change: '' },
  ];

  const statusMap = { 
    COMPLETED: { label: t('admin.status.completed'), class: 'bg-success/10 text-success border border-success/20' }, 
    PENDING: { label: t('admin.status.pending'), class: 'bg-warning/10 text-warning border border-warning/20' }, 
    FAILED: { label: t('admin.status.failed'), class: 'bg-error-container text-on-error-container text-error border border-error/20' } 
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="font-sora text-3xl font-bold text-on-surface">Dashboard</h2>
        <p className="text-on-surface-variant font-medium mt-1">Tổng quan hệ thống TicketBox</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, i) => (
          <div key={i} className={`bg-surface border border-outline-variant rounded-2xl p-6 flex flex-col hover:border-outline-variant transition-colors group relative overflow-hidden`}>
            <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl opacity-20 ${kpi.bg} group-hover:opacity-40 transition-opacity`} />
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 border ${kpi.bg} ${kpi.color} ${kpi.border}`}>
              <kpi.icon size={24} />
            </div>
            <div className="text-sm font-semibold text-outline-variant uppercase tracking-wider mb-1">{kpi.label}</div>
            <div className="font-sora text-2xl font-bold text-on-surface mb-2">{kpi.value}</div>
            {kpi.change && (
              <div className={`flex items-center gap-1 text-xs font-bold ${kpi.isPositive ? 'text-success' : 'text-error'}`}>
                {kpi.isPositive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} {kpi.change} so với tháng trước
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <div className="lg:col-span-2 bg-surface border border-outline-variant rounded-2xl p-6">
          <h4 className="font-sora text-lg font-bold text-on-surface mb-6">Doanh thu theo tháng</h4>
          <div className="h-[300px]">
            <Bar data={chartData} options={chartOptions} />
          </div>
        </div>

        {/* Top Concerts */}
        <div className="bg-surface border border-outline-variant rounded-2xl p-6">
          <h4 className="font-sora text-lg font-bold text-on-surface mb-6">Top Concert (Doanh thu)</h4>
          <div className="flex flex-col gap-4">
            {stats.topConcerts.map((c, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl hover:bg-surface-container transition-colors">
                <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center font-sora font-bold text-sm text-on-surface-variant border border-outline-variant">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-on-surface truncate">{c.title}</div>
                  <div className="text-xs text-on-surface-variant mt-0.5">{c.ticketsSold.toLocaleString()} vé đã bán</div>
                </div>
                <div className="font-sora font-bold text-secondary text-sm shrink-0">
                  {formatCurrency(c.revenue)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-surface border border-outline-variant rounded-2xl p-6 overflow-hidden">
        <h4 className="font-sora text-lg font-bold text-on-surface mb-6">Đơn hàng gần đây</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-outline-variant">
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider">Mã đơn</th>
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider">Khách hàng</th>
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider">Concert</th>
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider text-right">Số tiền</th>
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider text-center">Thời gian</th>
                <th className="py-3 px-4 text-xs font-bold text-outline-variant uppercase tracking-wider text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2C31]/50">
              {stats.recentOrders.map(o => (
                <tr key={o.id} className="hover:bg-surface-container/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-primary">{o.id}</td>
                  <td className="py-3 px-4 font-medium text-sm text-on-surface">{o.user}</td>
                  <td className="py-3 px-4 text-sm text-on-surface truncate max-w-[200px]">{o.concert}</td>
                  <td className="py-3 px-4 font-sora font-bold text-sm text-secondary text-right">{formatCurrency(o.amount)}</td>
                  <td className="py-3 px-4 text-xs text-on-surface-variant text-center">{o.time}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-flex px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest ${statusMap[o.status].class}`}>
                      {statusMap[o.status].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
