import { useState, useEffect, useCallback } from 'react';
import { getOutboxAll, getCheckedInTickets, syncOutbox, getAuthToken } from '../db/indexedDB';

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
      const count = await syncOutbox(token, import.meta.env.VITE_API_URL);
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
        borderLeft: `4px solid ${isPending ? '#ff9800' : '#4caf50'}`,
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
          background: isPending ? '#fff3e0' : '#e8f5e9',
          color: isPending ? '#e65100' : '#2e7d32',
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
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.875rem',
    maxWidth: '480px',
    margin: '0 auto',
  },
  summaryRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.75rem',
  },
  summaryCard: {
    background: '#fff',
    borderRadius: '12px',
    padding: '1rem',
    textAlign: 'center',
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
    border: '1px solid #e0e0e0',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
  },
  summaryCardWarn: {
    background: '#fff8f0',
    borderColor: '#ffcc02',
  },
  summaryNum: {
    fontSize: '2.25rem',
    fontWeight: 700,
    color: '#1565c0',
    lineHeight: 1,
  },
  summaryLabel: {
    fontSize: '0.8rem',
    color: '#757575',
    fontWeight: 500,
  },
  actionsRow: {
    display: 'flex',
    gap: '0.5rem',
  },
  refreshBtn: {
    flex: 1,
    padding: '0.65rem',
    background: '#fff',
    border: '1.5px solid #e0e0e0',
    borderRadius: '10px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 500,
    color: '#424242',
  },
  syncBtn: {
    flex: 1,
    padding: '0.65rem',
    background: '#1565c0',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#fff',
  },
  syncMsgBase: {
    padding: '0.7rem 1rem',
    borderRadius: '8px',
    border: '1.5px solid',
    fontSize: '0.875rem',
    fontWeight: 500,
  },
  offlineNote: {
    padding: '0.6rem 1rem',
    background: '#fafafa',
    border: '1px dashed #bdbdbd',
    borderRadius: '8px',
    fontSize: '0.85rem',
    color: '#757575',
    textAlign: 'center',
  },
  loadingText: {
    textAlign: 'center',
    color: '#9e9e9e',
    padding: '2rem 0',
  },
  sectionTitle: {
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#424242',
    marginBottom: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  sectionBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '20px',
    height: '20px',
    padding: '0 5px',
    background: '#f44336',
    color: '#fff',
    borderRadius: '10px',
    fontSize: '0.7rem',
    fontWeight: 700,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
};

const cardStyles = {
  card: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.75rem 1rem',
    background: '#fff',
    borderRadius: '8px',
    boxShadow: '0 1px 2px rgba(0,0,0,0.07)',
    border: '1px solid #eeeeee',
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
    marginRight: '0.75rem',
  },
  qrCode: {
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#212121',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  ticketType: {
    fontSize: '0.75rem',
    color: '#1565c0',
    fontWeight: 500,
  },
  timestamp: {
    fontSize: '0.73rem',
    color: '#9e9e9e',
  },
  tag: {
    flexShrink: 0,
    padding: '0.25rem 0.55rem',
    borderRadius: '5px',
    fontSize: '0.75rem',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
};

export default HistoryPage;
