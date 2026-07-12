import { useState, useEffect, useCallback } from 'react';
import { initDB, getOutboxAll, clearTickets, addTickets, getAuthToken, syncOutbox, syncOutboxGuests, addGuests } from './db/indexedDB';
import ScanPage from './pages/ScanPage';
import HistoryPage from './pages/HistoryPage';

import ConcertListPage from './pages/ConcertListPage';
import LoginPage from './pages/LoginPage';
import NetworkStatusBanner from './components/NetworkStatusBanner';

import { getApiUrl } from './config';

import SyncPage from './pages/SyncPage';
import GuestPage from './pages/GuestPage';
import SettingsPage from './pages/SettingsPage';

function App() {
  const [activeTab, setActiveTab] = useState('sync'); // Default to sync per order
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const [outboxCount, setOutboxCount] = useState(0);
  const [selectedConcert, setSelectedConcert] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // syncState drives the network banner's sync-progress text
  // null | { status: 'syncing' | 'success' | 'error' | 'skip', count?: number }
  const [syncState, setSyncState] = useState(null);

  const refreshBadge = useCallback(async () => {
    const items = await getOutboxAll();
    setOutboxCount(items.length);
  }, []);

  const performAutoSync = useCallback(async (concertId) => {
    if (!onlineStatus) return;
    setSyncState({ status: 'syncing' });
    try {
      const token = await getAuthToken();
      
      // 1. Đồng bộ lên (Push) những dữ liệu đã làm lúc offline
      await syncOutbox(token, getApiUrl());
      await syncOutboxGuests(token, getApiUrl());

      // 2. Kéo (Pull) danh sách vé mới nhất
      await clearTickets();
      const resTickets = await fetch(`${getApiUrl()}/api/checkin/offline-bundle/${concertId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      let fetchedTickets = 0;
      if (resTickets.ok) {
        const data = await resTickets.json();
        if (data.tickets) {
          const ticketsToSave = data.tickets.map(t => ({
            id: t.id,
            qr_code: t.qrCode,
            status: t.status,
            checked_in_at: t.checkedInAt,
            name: t.ticketType?.name || ''
          }));
          await addTickets(ticketsToSave);
          fetchedTickets = ticketsToSave.length;
        }
      }

      // 3. Kéo (Pull) danh sách khách mời mới nhất
      const resGuests = await fetch(`${getApiUrl()}/api/concerts/${concertId}/guests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resGuests.ok) {
        const data = await resGuests.json();
        if (data.guests) {
          await addGuests(data.guests);
        }
      }

      setSyncState({ status: 'success', count: fetchedTickets });
      refreshBadge();
    } catch (err) {
      console.error('Auto sync error:', err);
      setSyncState({ status: 'error', message: 'Lỗi đồng bộ tự động.' });
    }
  }, [onlineStatus, refreshBadge]);

  useEffect(() => {
    initDB().then(async () => {
      refreshBadge();
      const token = await getAuthToken();
      if (token) {
        setIsAuthenticated(true);
      }
      setIsAuthLoading(false);
    });

    const handleOnline = () => setOnlineStatus(true);
    const handleOffline = () => {
      setOnlineStatus(false);
      setSyncState(null); // reset stale sync state when going offline
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // ── Auto-sync event listeners ──────────────────────────────────────────
    const onSyncStart = () => setSyncState({ status: 'syncing' });
    const onSyncComplete = (e) => {
      setSyncState({ status: 'success', count: e.detail?.count ?? 0 });
      refreshBadge();
    };
    const onSyncError = (e) => {
      setSyncState({ status: 'error', message: e.detail?.message });
    };
    const onSyncSkip = () => setSyncState({ status: 'skip' });

    window.addEventListener('pwa:sync-start', onSyncStart);
    window.addEventListener('pwa:sync-complete', onSyncComplete);
    window.addEventListener('pwa:sync-error', onSyncError);
    window.addEventListener('pwa:sync-skip', onSyncSkip);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pwa:sync-start', onSyncStart);
      window.removeEventListener('pwa:sync-complete', onSyncComplete);
      window.removeEventListener('pwa:sync-error', onSyncError);
      window.removeEventListener('pwa:sync-skip', onSyncSkip);
    };
  }, [refreshBadge]);

  // Bộ đếm 1 phút Auto-sync
  useEffect(() => {
    if (!onlineStatus || !selectedConcert) return;
    
    const intervalId = setInterval(() => {
      console.log('Running 1-minute auto sync...');
      performAutoSync(selectedConcert.id);
    }, 60000); // 1 minute
    
    return () => clearInterval(intervalId);
  }, [onlineStatus, selectedConcert, performAutoSync]);

  const handleSelectConcert = async (concert) => {
    setSelectedConcert(concert);
    await performAutoSync(concert.id);
  };

  const handleBackToConcerts = () => {
    setSelectedConcert(null);
  };

  const handleLogout = async () => {
    await clearTickets(); // Security measure
    await import('./db/indexedDB').then(m => m.setAuthToken(null));
    setIsAuthenticated(false);
    setSelectedConcert(null);
  };

  if (isAuthLoading) {
    return (
      <div style={appStyles.shell}>
        <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
          Đang kiểm tra đăng nhập...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={() => setIsAuthenticated(true)} />;
  }

  if (!selectedConcert) {
    return (
      <div style={appStyles.shell}>
        <header style={appStyles.header}>
          <span style={appStyles.headerTitle}>🎫 TicketBox Check-in</span>
          <button onClick={handleLogout} style={appStyles.logoutBtn}>
            Đăng xuất
          </button>
        </header>
        <NetworkStatusBanner onlineStatus={onlineStatus} syncState={syncState} />
        <main style={appStyles.content}>
          <ConcertListPage onSelectConcert={handleSelectConcert} />
        </main>
      </div>
    );
  }

  return (
    <div style={appStyles.shell}>
      {/* ── Header ── */}
      <header style={appStyles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button onClick={handleBackToConcerts} style={appStyles.backBtn}>❮</button>
          <span style={appStyles.headerTitle} className="truncate">{selectedConcert.title}</span>
        </div>
        <div style={appStyles.statusPill}>
          <div
            style={{
              ...appStyles.statusDot,
              background: onlineStatus ? 'var(--success-color)' : 'var(--warning-color)',
              color: onlineStatus ? 'var(--success-color)' : 'var(--warning-color)',
              animation: onlineStatus ? 'none' : 'pulse 1.5s infinite ease-in-out'
            }}
          />
          {onlineStatus ? 'Online' : 'Offline'}
        </div>
      </header>

      {/* ── Network status toast ── */}
      <NetworkStatusBanner onlineStatus={onlineStatus} syncState={syncState} />

      {/* ── Page content ── */}
      <main style={appStyles.content}>
        {activeTab === 'sync' && <SyncPage onlineStatus={onlineStatus} selectedConcert={selectedConcert} onRefreshBadge={refreshBadge} />}
        {activeTab === 'scan' && <ScanPage onScanComplete={refreshBadge} selectedConcert={selectedConcert} />}
        {activeTab === 'guest' && <GuestPage selectedConcert={selectedConcert} onlineStatus={onlineStatus} />}
        {activeTab === 'history' && <HistoryPage onlineStatus={onlineStatus} onRefreshBadge={refreshBadge} selectedConcert={selectedConcert} />}
        {activeTab === 'settings' && <SettingsPage />}
      </main>

      {/* ── Bottom navigation ── */}
      <nav style={appStyles.bottomNav}>
        <NavTab icon="🔄" label="Đồng bộ" active={activeTab === 'sync'} onClick={() => setActiveTab('sync')} />
        <NavTab icon="📷" label="Quét QR" active={activeTab === 'scan'} onClick={() => setActiveTab('scan')} />
        <NavTab icon="👥" label="Khách mời" active={activeTab === 'guest'} onClick={() => setActiveTab('guest')} />
        <NavTab icon="📋" label="Lịch sử" active={activeTab === 'history'} badge={outboxCount} onClick={() => setActiveTab('history')} />
        <NavTab icon="⚙️" label="Cài đặt" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </nav>
    </div>
  );
}

// ── NavTab sub-component ─────────────────────────────────────────────────────

function NavTab({ icon, label, active, badge, onClick }) {
  return (
    <button onClick={onClick} style={{ ...appStyles.navBtn, ...(active ? appStyles.navBtnActive : {}) }}>
      <span style={appStyles.navIcon}>{icon}</span>
      <span style={appStyles.navLabel}>{label}</span>
      {badge > 0 && <span style={appStyles.badge}>{badge > 99 ? '99+' : badge}</span>}
    </button>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const appStyles = {
  shell: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    overflowX: 'hidden',
    background: 'var(--bg-color)',
    color: 'var(--text-primary)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 1rem',
    height: '64px',
    flexShrink: 0,
    zIndex: 100,
    position: 'sticky',
    top: 0,
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderBottom: '1px solid var(--border-color)',
  },
  headerTitle: {
    fontFamily: '\'Outfit\', sans-serif',
    fontWeight: 700,
    fontSize: '1.2rem',
    letterSpacing: '0.02em',
    color: 'var(--primary-color)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '200px',
  },
  backBtn: {
    background: 'var(--surface-elevated)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
    width: '32px',
    height: '32px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    fontSize: '1rem',
  },
  logoutBtn: {
    background: 'rgba(239, 68, 68, 0.15)',
    color: 'var(--error-color)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    padding: '0.4rem 0.8rem',
    borderRadius: '16px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
    fontFamily: '\'Outfit\', sans-serif'
  },
  statusPill: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '0.35rem 0.8rem',
    borderRadius: '20px',
    fontSize: '0.75rem',
    fontWeight: 600,
    background: 'var(--surface-elevated)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
  },
  statusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    boxShadow: '0 0 8px currentColor',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    paddingBottom: '80px',
    overscrollBehavior: 'contain',
  },
  bottomNav: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    height: '70px',
    display: 'flex',
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderTop: '1px solid var(--border-color)',
    zIndex: 100,
    paddingBottom: 'env(safe-area-inset-bottom, 0)',
  },
  navBtn: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    position: 'relative',
    color: 'var(--text-secondary)',
    gap: '4px',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  navBtnActive: {
    color: 'var(--primary-color)',
  },
  navIcon: {
    fontSize: '1.4rem',
    lineHeight: 1,
    transition: 'transform 0.2s',
  },
  navLabel: {
    fontSize: '0.7rem',
    fontWeight: 600,
    letterSpacing: '0.02em',
  },
  badge: {
    position: 'absolute',
    top: '8px',
    right: 'calc(50% - 24px)',
    minWidth: '18px',
    height: '18px',
    padding: '0 4px',
    background: 'var(--error-color)',
    color: '#fff',
    borderRadius: '9px',
    fontSize: '0.65rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
    boxShadow: '0 2px 4px rgba(239, 68, 68, 0.3)',
  },
};

export default App;
