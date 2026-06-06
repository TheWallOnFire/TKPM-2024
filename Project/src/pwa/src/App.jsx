import { useState, useEffect, useCallback } from 'react';
import { initDB, getOutboxAll } from './db/indexedDB';
import ScanPage from './pages/ScanPage';
import HistoryPage from './pages/HistoryPage';
import NetworkStatusBanner from './components/NetworkStatusBanner';

function App() {
  const [activeTab, setActiveTab] = useState('scan');
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const [outboxCount, setOutboxCount] = useState(0);
  // syncState drives the network banner's sync-progress text
  // null | { status: 'syncing' | 'success' | 'error' | 'skip', count?: number }
  const [syncState, setSyncState] = useState(null);

  const refreshBadge = useCallback(async () => {
    const items = await getOutboxAll();
    setOutboxCount(items.length);
  }, []);

  useEffect(() => {
    initDB().then(() => refreshBadge());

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

  return (
    <div style={appStyles.shell}>
      {/* ── Header ── */}
      <header style={appStyles.header}>
        <span style={appStyles.headerTitle}>🎫 TicketBox Check-in</span>
        <span
          style={{
            ...appStyles.statusPill,
            background: onlineStatus ? 'rgba(255,255,255,0.25)' : 'rgba(255,152,0,0.9)',
          }}
        >
          {onlineStatus ? '● Online' : '● Offline'}
        </span>
      </header>

      {/* ── Network status toast ── */}
      <NetworkStatusBanner onlineStatus={onlineStatus} syncState={syncState} />

      {/* ── Page content ── */}
      <main style={appStyles.content}>
        {activeTab === 'scan' && <ScanPage onScanComplete={refreshBadge} />}
        {activeTab === 'history' && <HistoryPage onlineStatus={onlineStatus} onRefreshBadge={refreshBadge} />}
      </main>

      {/* ── Bottom navigation ── */}
      <nav style={appStyles.bottomNav}>
        <NavTab icon="📷" label="Quét QR" active={activeTab === 'scan'} onClick={() => setActiveTab('scan')} />
        <NavTab icon="📋" label="Lịch sử" active={activeTab === 'history'} badge={outboxCount} onClick={() => setActiveTab('history')} />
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
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 1rem',
    height: '56px',
    background: '#1565c0',
    color: '#fff',
    flexShrink: 0,
    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
    zIndex: 100,
  },
  headerTitle: {
    fontWeight: 600,
    fontSize: '1.05rem',
    letterSpacing: '0.01em',
  },
  statusPill: {
    padding: '0.25rem 0.65rem',
    borderRadius: '12px',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.4)',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    paddingBottom: '72px',
    overscrollBehavior: 'contain',
  },
  bottomNav: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    height: '64px',
    display: 'flex',
    background: '#fff',
    borderTop: '1px solid #e0e0e0',
    boxShadow: '0 -2px 10px rgba(0,0,0,0.08)',
    zIndex: 100,
  },
  navBtn: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    position: 'relative',
    color: '#9e9e9e',
    gap: '2px',
    transition: 'color 0.15s',
    paddingBottom: 'env(safe-area-inset-bottom, 0)',
  },
  navBtnActive: {
    color: '#1565c0',
  },
  navIcon: {
    fontSize: '1.35rem',
    lineHeight: 1,
  },
  navLabel: {
    fontSize: '0.68rem',
    fontWeight: 500,
  },
  badge: {
    position: 'absolute',
    top: '6px',
    right: 'calc(50% - 20px)',
    minWidth: '17px',
    height: '17px',
    padding: '0 4px',
    background: '#f44336',
    color: '#fff',
    borderRadius: '9px',
    fontSize: '0.65rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
  },
};

export default App;
