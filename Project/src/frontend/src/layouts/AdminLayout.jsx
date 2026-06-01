import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LayoutDashboard, Music, Users, FileText, LogOut, Ticket, ChevronLeft, ShoppingBag } from 'lucide-react';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { path: '/admin', icon: LayoutDashboard, label: t('admin.dashboard'), exact: true },
    { path: '/admin/concerts', icon: Music, label: t('admin.concerts') },
    { path: '/admin/guests', icon: Users, label: t('admin.guests') },
    { path: '/admin/users', icon: Users, label: t('admin.users') },
    { path: '/admin/orders', icon: ShoppingBag, label: t('admin.orders') },
  ];

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  return (
    <div className="flex min-h-screen bg-background text-on-surface font-inter">
      {/* Sidebar */}
      <aside className="w-[260px] bg-surface border-r border-outline-variant flex flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="h-[72px] flex items-center justify-between px-6 border-b border-outline-variant">
          <Link to="/" className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors group">
            <ChevronLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <Ticket size={20} className="text-primary-container" />
            <span className="font-sora font-extrabold text-lg text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">TicketBox</span>
          </Link>
          <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container border-primary text-primary border border-primary/20 text-[10px] font-bold uppercase tracking-wider">Admin</span>
        </div>

        <nav className="flex-1 overflow-y-auto py-6 px-4 flex flex-col gap-2">
          {navItems.map(item => {
            const active = isActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${
                  active 
                    ? 'bg-primary-container/20 text-primary shadow-[inset_4px_0_0_var(--color-primary)]' 
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <item.icon size={20} className={active ? 'text-primary' : 'text-outline-variant'} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-outline-variant">
          <div className="flex items-center justify-between bg-surface-container-low p-3 rounded-xl border border-outline-variant">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                {user?.name?.charAt(0)}
              </div>
              <div className="overflow-hidden">
                <div className="text-sm font-semibold text-on-surface truncate">{user?.name}</div>
                <div className="text-xs text-outline-variant">Organizer</div>
              </div>
            </div>
            <button 
              className="p-2 text-outline-variant hover:text-error hover:bg-error-container text-on-error-container rounded-lg transition-colors"
              onClick={() => { logout(); navigate('/'); }}
              title="Đăng xuất"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
