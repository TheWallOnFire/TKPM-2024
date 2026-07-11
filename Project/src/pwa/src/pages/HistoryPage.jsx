import { useState, useEffect, useCallback } from 'react';
import { getOutboxAll, getCheckedInTickets, syncOutbox, getAuthToken } from '../db/indexedDB';
import { getApiUrl } from '../config';

function HistoryPage({ onlineStatus, onRefreshBadge }) {
  const [outbox, setOutbox] = useState([]);
  const [checkedIn, setCheckedIn] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null); // { type: 'success'|'error', text: string }

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [ob, ci] = await Promise.all([getOutboxAll(), getCheckedInTickets()]);
      setOutbox(ob);
      setCheckedIn(ci);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const intervalId = setInterval(() => {
      refresh();
    }, 60000);
    return () => clearInterval(intervalId);
  }, [refresh]);

  const handleSync = async () => {
    setSyncMsg(null);
    setSyncing(true);
    try {
      const token = await getAuthToken();
      if (!token) {
        setSyncMsg({ type: 'error', text: 'Chưa có token xác thực. Vui lòng đăng nhập trước khi đồng bộ.' });
        return;
      }
      const count = await syncOutbox(token, getApiUrl());
      setSyncMsg({ type: 'success', text: `Đồng bộ thành công: ${count} vé đã gửi lên máy chủ.` });
      await refresh();
      onRefreshBadge?.();
    } catch (err) {
      setSyncMsg({ type: 'error', text: 'Đồng bộ thất bại: ' + err.message });
    } finally {
      setSyncing(false);
    }
  };

  // Set of qr_codes still waiting in outbox (not yet synced to server)
  const pendingCodes = new Set(outbox.map((o) => o.qr_code));

  return (
    <div style={styles.page}>
      {/* ── Summary cards ── */}
      <div style={styles.summaryRow}>
        <div style={styles.summaryCard}>
          <span style={styles.summaryNum}>{loading ? '—' : checkedIn.length}</span>
          <span style={styles.summaryLabel}>Đã check-in</span>
        </div>
        <div style={{ ...styles.summaryCard, ...(outbox.length > 0 ? styles.summaryCardWarn : {}) }}>
          <span style={{ ...styles.summaryNum, ...(outbox.length > 0 ? { color: '#e65100' } : {}) }}>{loading ? '—' : outbox.length}</span>
          <span style={styles.summaryLabel}>Chờ đồng bộ</span>
        </div>
      </div>

      {/* ── Action bar ── */}
      <div style={styles.actionsRow}>
        <button onClick={refresh} disabled={loading} style={styles.refreshBtn}>
          🔄 Làm mới
        </button>
        {outbox.length > 0 && onlineStatus && (
          <button onClick={handleSync} disabled={syncing} style={styles.syncBtn}>
            {syncing ? 'Đang gửi…' : '⬆ Đồng bộ ngay'}
          </button>
        )}
      </div>

      {/* ── Sync result message ── */}
      {syncMsg && (
        <div
          style={{
            ...styles.syncMsgBase,
            background: syncMsg.type === 'success' ? '#e8f5e9' : '#ffebee',
            borderColor: syncMsg.type === 'success' ? '#a5d6a7' : '#ef9a9a',
            color: syncMsg.type === 'success' ? '#2e7d32' : '#c62828',
          }}
        >
          {syncMsg.type === 'success' ? '✓ ' : '✗ '}
          {syncMsg.text}
        </div>
      )}

      {/* ── Offline note ── */}
      {outbox.length > 0 && !onlineStatus && <div style={styles.offlineNote}>📡 Không có mạng — dữ liệu sẽ tự đồng bộ khi kết nối trở lại</div>}

      {loading && <p style={styles.loadingText}>Đang tải…</p>}

      {/* ── Pending sync section ── */}
      {!loading && outbox.length > 0 && (
        <section>
          <h3 style={styles.sectionTitle}>
            <span style={styles.sectionBadge}>{outbox.length}</span>
            Chờ đồng bộ
          </h3>
          <div style={styles.list}>
            {outbox.map((item) => (
              <TicketCard key={item.sync_id} qrCode={item.qr_code} time={item.checked_at} status="pending" />
            ))}
          </div>
        </section>
      )}

      {/* ── Checked-in history ── */}
      {!loading && checkedIn.length > 0 && (
        <section>
          <h3 style={styles.sectionTitle}>Đã check-in trên thiết bị</h3>
          <div style={styles.list}>
            {[...checkedIn]
              .sort((a, b) => new Date(b.checked_in_at) - new Date(a.checked_in_at))
              .map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  qrCode={ticket.qr_code}
                  name={ticket.name}
                  time={ticket.checked_in_at}
                  status={pendingCodes.has(ticket.qr_code) ? 'pending' : 'synced'}
                />
              ))}
          </div>
        </section>
      )}

      {/* ── Empty state ── */}
      {!loading && checkedIn.length === 0 && outbox.length === 0 && (
        <div style={styles.empty}>
          <p style={{ fontSize: '3rem', margin: 0 }}>📭</p>
          <p style={{ color: '#9e9e9e', marginTop: '0.75rem', fontSize: '0.95rem' }}>Chưa có vé nào được check-in</p>
        </div>
      )}
    </div>
  );
}

// ── Sub-component ─────────────────────────────────────────────────────────────

function TicketCard({ qrCode, name, time, status }) {
  const isPending = status === 'pending';
  return (
    <div
      style={{
        ...cardStyles.card,
        borderLeft: `4px solid ${isPending ? 'var(--warning-color)' : 'var(--success-color)'}`,
      }}
    >
      <div style={cardStyles.left}>
        <span style={cardStyles.qrCode}>{qrCode}</span>
        {name && <span style={cardStyles.ticketType}>{name}</span>}
        <span style={cardStyles.timestamp}>
          {new Date(time).toLocaleTimeString('vi-VN')}
          &nbsp;·&nbsp;
          {new Date(time).toLocaleDateString('vi-VN')}
        </span>
      </div>
      <span
        style={{
          ...cardStyles.tag,
          background: isPending ? 'rgba(245, 158, 11, 0.15)' : 'var(--success-bg)',
          color: isPending ? 'var(--warning-color)' : 'var(--success-color)',
        }}
      >
        {isPending ? '⏳ Chờ' : '✓ Đã sync'}
      </span>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = {
  page: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    maxWidth: '480px',
    margin: '0 auto',
    animation: 'fadeIn 0.3s ease-out',
  },
  summaryRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.75rem',
  },
  summaryCard: {
    background: 'var(--surface-color)',
    borderRadius: '20px',
    padding: '1.25rem 1rem',
    textAlign: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
    border: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
    transition: 'transform 0.2s',
  },
  summaryCardWarn: {
    background: 'var(--surface-elevated)',
    borderColor: 'var(--warning-color)',
  },
  summaryNum: {
    fontSize: '2.5rem',
    fontWeight: 800,
    color: 'var(--primary-color)',
    lineHeight: 1,
  },
  summaryLabel: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    fontWeight: 600,
  },
  actionsRow: {
    display: 'flex',
    gap: '0.75rem',
  },
  refreshBtn: {
    flex: 1,
    padding: '0.75rem',
    background: 'var(--surface-elevated)',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    transition: 'all 0.2s',
  },
  syncBtn: {
    flex: 1,
    padding: '0.75rem',
    background: 'var(--primary-color)',
    border: 'none',
    borderRadius: '16px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 700,
    color: '#fff',
    boxShadow: '0 4px 16px rgba(6, 182, 212, 0.3)',
  },
  syncMsgBase: {
    padding: '0.85rem 1rem',
    borderRadius: '12px',
    border: '1px solid',
    fontSize: '0.9rem',
    fontWeight: 600,
    animation: 'slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  offlineNote: {
    padding: '0.75rem 1rem',
    background: 'var(--surface-elevated)',
    border: '1px dashed var(--border-color)',
    borderRadius: '12px',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    textAlign: 'center',
    fontWeight: 500,
  },
  loadingText: {
    textAlign: 'center',
    color: 'var(--text-secondary)',
    padding: '2rem 0',
    fontWeight: 500,
  },
  sectionTitle: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    marginBottom: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  sectionBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '22px',
    height: '22px',
    padding: '0 6px',
    background: 'var(--error-color)',
    color: '#fff',
    borderRadius: '11px',
    fontSize: '0.75rem',
    fontWeight: 800,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    opacity: 0.7,
  },
};

const cardStyles = {
  card: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem',
    background: 'var(--surface-color)',
    borderRadius: '16px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
    border: '1px solid var(--border-color)',
    transition: 'transform 0.2s',
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    minWidth: 0,
    marginRight: '0.75rem',
  },
  qrCode: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  ticketType: {
    fontSize: '0.8rem',
    color: 'var(--primary-color)',
    fontWeight: 600,
  },
  timestamp: {
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
    fontWeight: 500,
  },
  tag: {
    flexShrink: 0,
    padding: '0.35rem 0.65rem',
    borderRadius: '8px',
    fontSize: '0.8rem',
    fontWeight: 700,
    whiteSpace: 'nowrap',
  },
};

export default HistoryPage;
