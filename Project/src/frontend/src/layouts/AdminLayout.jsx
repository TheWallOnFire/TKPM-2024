import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Bell, CircleHelp, LayoutDashboard, LogOut, Music, Plus, Search, ShoppingBag, Ticket, Users } from 'lucide-react';
import { getUserDisplayName } from '../utils/user';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const displayName = getUserDisplayName(user);

  const navItems = [
    { path: '/admin', icon: LayoutDashboard, label: t('admin.dashboard'), exact: true },
    { path: '/admin/concerts', icon: Music, label: t('admin.concerts') },
    { path: '/admin/guests', icon: Users, label: t('admin.guests') },
    ...(user?.role === 'ADMIN' ? [{ path: '/admin/users', icon: Users, label: t('admin.users') }] : []),
    { path: '/admin/orders', icon: ShoppingBag, label: t('admin.orders') },
  ];

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  return (
    <div className="flex min-h-screen bg-background text-on-surface font-inter">
      <aside className="w-[260px] bg-surface border-r border-outline-variant flex flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="h-[88px] flex flex-col justify-center px-6 border-b border-outline-variant">
          <Link to="/admin" className="flex items-center gap-2 text-on-surface transition-colors group">
            <Ticket size={22} className="text-primary" />
            <span className="font-sora font-extrabold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">TicketBox Pro</span>
          </Link>
          <span className="mt-1 text-xs font-bold text-on-surface-variant">Management Portal</span>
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

        <div className="space-y-4 p-4 border-t border-outline-variant">
          <Link to="/admin/concerts/new" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-sm font-bold text-white shadow-[0_0_24px_rgba(157,0,255,0.25)]">
            <Plus size={18} />
            {t('admin.createEvent')}
          </Link>
          <div className="flex items-center justify-between bg-surface-container-low p-3 rounded-xl border border-outline-variant">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                {displayName.charAt(0)}
              </div>
              <div className="overflow-hidden">
                <div className="text-sm font-semibold text-on-surface truncate">{displayName}</div>
                <div className="text-xs text-outline-variant">{user?.role}</div>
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
        <header className="h-[72px] border-b border-outline-variant bg-surface/70 backdrop-blur-xl px-8 flex items-center justify-between">
          <div className="relative w-full max-w-[420px]">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant" />
            <input
              className="h-11 w-full rounded-full border border-outline-variant bg-surface-container py-2 pl-10 pr-4 text-sm text-on-surface outline-none focus:border-primary"
              placeholder={t('admin.searchPlaceholder')}
            />
          </div>
          <div className="flex items-center gap-5">
            <button className="text-sm font-bold text-on-surface-variant hover:text-on-surface">{t('admin.support')}</button>
            <button className="text-sm font-bold text-on-surface-variant hover:text-on-surface">{t('admin.docs')}</button>
            <div className="h-8 w-px bg-outline-variant" />
            <button className="text-on-surface-variant hover:text-primary"><Bell size={19} /></button>
            <button className="text-on-surface-variant hover:text-primary"><CircleHelp size={19} /></button>
          </div>
        </header>
        <div className="flex-1 p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
