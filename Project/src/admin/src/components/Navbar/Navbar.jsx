import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCart } from '../../contexts/CartContext';
import { LoadingOverlay } from '../LoadingSpinner/LoadingSpinner';
import { Ticket, Menu, X, LogOut, User, LayoutDashboard, Globe, ShoppingCart, Settings } from 'lucide-react';
import { getUserDisplayName, isAdminRole } from '../../utils/user';

export default function Navbar() {
  const { isAuthenticated, user, role, logout } = useAuth();
  const { t, locale, toggleLocale } = useLanguage();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    setDropdownOpen(false);
    setMobileOpen(false);
    await new Promise(resolve => setTimeout(resolve, 250));
    logout();
    navigate('/');
    setLogoutLoading(false);
  };

  const isActive = (path) => location.pathname === path;
  const displayName = getUserDisplayName(user);

  const getRoleBadgeClass = () => {
    if (isAdminRole(role)) return 'bg-tertiary-container text-on-tertiary-container text-tertiary';
    if (role === 'CHECKER') return 'bg-secondary-container text-on-secondary-container text-secondary';
    return 'bg-primary-container/20 text-primary';
  };

  const getRoleLabel = () => {
    if (role === 'ADMIN') return t('profile.role.admin');
    if (role === 'ORGANIZER') return t('profile.role.organizer');
    if (role === 'CHECKER') return t('profile.role.checker');
    return t('profile.role.audience');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-surface/80 backdrop-blur-[20px] border-b border-outline-variant h-[72px]" id="main-navbar">
      {logoutLoading && <LoadingOverlay text={t('nav.loggingOut')} />}

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px] h-full flex items-center justify-between">
        
        {/* Logo */}
        <Link to={isAuthenticated ? "/home" : "/"} className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container shadow-[0_0_15px_rgba(157,0,255,0.3)] group-hover:shadow-[0_0_20px_rgba(157,0,255,0.5)] transition-shadow">
            <Ticket size={18} />
          </div>
          <span className="font-sora text-xl font-extrabold tracking-tight text-on-surface">TicketBox</span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-8">
          <Link to={isAuthenticated ? "/home" : "/"} className={`font-inter text-sm font-semibold transition-colors hover:text-primary ${isActive(isAuthenticated ? '/home' : '/') ? 'text-primary' : 'text-on-surface-variant'}`}>
            {t('nav.home')}
          </Link>
          <Link to="/concerts" className={`font-inter text-sm font-semibold transition-colors hover:text-primary ${isActive('/concerts') ? 'text-primary' : 'text-on-surface-variant'}`}>
            {t('nav.concerts')}
          </Link>
          <Link to="/artists" className={`font-inter text-sm font-semibold transition-colors hover:text-primary ${isActive('/artists') ? 'text-primary' : 'text-on-surface-variant'}`}>
            {t('nav.artists')}
          </Link>
          {isAuthenticated && (
            <Link to="/history" className={`font-inter text-sm font-semibold transition-colors hover:text-primary ${isActive('/history') ? 'text-primary' : 'text-on-surface-variant'}`}>
              {t('nav.history')}
            </Link>
          )}
          {isAuthenticated && (
            <Link to="/profile" className={`font-inter text-sm font-semibold transition-colors hover:text-primary ${isActive('/profile') ? 'text-primary' : 'text-on-surface-variant'}`}>
              {t('nav.account')}
            </Link>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {/* Language Toggle */}
          <button
            onClick={toggleLocale}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container border border-outline-variant hover:bg-surface-container-highest transition-colors text-on-surface-variant hover:text-on-surface text-sm font-semibold"
            title={locale === 'en' ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
          >
            <Globe size={16} />
            <span className="uppercase">{locale}</span>
          </button>

          {/* Cart Icon */}
          <Link
            to="/cart"
            className="relative flex items-center justify-center p-2 rounded-lg bg-surface-container border border-outline-variant hover:bg-surface-container-highest transition-colors text-on-surface-variant hover:text-on-surface"
          >
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-error text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <div className="relative" ref={dropdownRef}>
              <button
                className="flex items-center gap-2 sm:gap-3 p-1 pr-3 sm:pr-4 rounded-full bg-surface-container border border-outline-variant hover:bg-surface-container-highest transition-colors"
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center font-bold text-sm">
                  {displayName.charAt(0)?.toUpperCase()}
                </div>
                <span className="hidden sm:block font-inter text-sm font-semibold text-on-surface max-w-[100px] truncate">{displayName}</span>
                <span className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getRoleBadgeClass()}`}>
                  {getRoleLabel()}
                </span>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-surface-container border border-outline-variant rounded-xl shadow-xl overflow-hidden py-2 animate-in fade-in slide-in-from-top-2">
                  <div className="px-4 py-2 opacity-70 flex items-center gap-2">
                    <User size={14} className="text-outline-variant" />
                    <span className="text-xs text-on-surface-variant truncate">{user.email}</span>
                  </div>
                  <div className="h-px bg-[#2C2C31] my-2" />
                  
                  {isAdminRole(role) && (
                    <button
                      className="w-full px-4 py-2.5 text-sm font-medium text-on-surface flex items-center gap-3 hover:bg-surface-container-highest transition-colors"
                      onClick={() => { navigate('/admin'); setDropdownOpen(false); }}
                    >
                      <LayoutDashboard size={16} className="text-tertiary" />
                      {t('nav.dashboard')}
                    </button>
                  )}
                  
                  <button
                    className="w-full px-4 py-2.5 text-sm font-medium text-on-surface flex items-center gap-3 hover:bg-surface-container-highest transition-colors"
                    onClick={() => { navigate('/profile'); setDropdownOpen(false); }}
                  >
                    <User size={16} className="text-primary" />
                    {t('nav.profile')}
                  </button>

                  <button
                    className="w-full px-4 py-2.5 text-sm font-medium text-on-surface flex items-center gap-3 hover:bg-surface-container-highest transition-colors"
                    onClick={() => { navigate('/my-tickets'); setDropdownOpen(false); }}
                  >
                    <Ticket size={16} className="text-secondary" />
                    {t('nav.myTickets')}
                  </button>

                  <button
                    className="w-full px-4 py-2.5 text-sm font-medium text-on-surface flex items-center gap-3 hover:bg-surface-container-highest transition-colors"
                    onClick={() => { navigate('/settings'); setDropdownOpen(false); }}
                  >
                    <Settings size={16} className="text-tertiary" />
                    {t('nav.settings') || 'Settings'}
                  </button>
                  
                  <div className="h-px bg-outline-variant my-2" />
                  
                  <button
                    className="w-full px-4 py-2.5 text-sm font-medium text-error flex items-center gap-3 hover:bg-error-container/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                  >
                    {logoutLoading ? (
                      <span className="h-4 w-4 rounded-full border-2 border-error/30 border-t-error animate-spin" />
                    ) : (
                      <LogOut size={16} />
                    )}
                    {logoutLoading ? t('nav.loggingOut') : t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-3">
              <Link to="/login" className="px-4 py-2 text-sm font-semibold text-on-surface hover:text-primary transition-colors">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="px-5 py-2 text-sm font-semibold text-on-primary-container bg-gradient-to-r from-primary-container to-secondary-container rounded-lg hover:shadow-[0_4px_15px_rgba(157,0,255,0.3)] transition-all">
                {t('nav.register')}
              </Link>
            </div>
          )}

          <button
            className="md:hidden text-on-surface p-1"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <div className={`md:hidden absolute top-[72px] left-0 w-full bg-surface border-b border-outline-variant transition-all duration-300 origin-top overflow-hidden ${mobileOpen ? 'max-h-[400px] opacity-100 pointer-events-auto' : 'max-h-0 opacity-0 pointer-events-none'}`}>
        <div className="flex flex-col p-4 gap-2">
          <Link to={isAuthenticated ? "/home" : "/"} className="px-4 py-3 text-sm font-semibold text-on-surface rounded-lg hover:bg-surface-container">{t('nav.home')}</Link>
          {isAuthenticated && (
            <>
              <Link to="/history" className="px-4 py-3 text-sm font-semibold text-on-surface rounded-lg hover:bg-surface-container">{t('nav.history')}</Link>
              <Link to="/my-tickets" className="px-4 py-3 text-sm font-semibold text-on-surface rounded-lg hover:bg-surface-container">{t('nav.myTickets')}</Link>
            </>
          )}
          {isAdminRole(role) && (
            <Link to="/admin" className="px-4 py-3 text-sm font-semibold text-on-surface rounded-lg hover:bg-surface-container">{t('nav.admin')}</Link>
          )}
          {!isAuthenticated && (
            <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-outline-variant">
              <Link to="/login" className="px-4 py-3 text-sm font-semibold text-center text-on-surface rounded-lg border border-outline-variant">{t('nav.login')}</Link>
              <Link to="/register" className="px-4 py-3 text-sm font-semibold text-center text-on-primary-container bg-primary-container rounded-lg">{t('nav.register')}</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
