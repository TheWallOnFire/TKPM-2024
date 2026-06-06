import { useState, useEffect, useRef } from 'react';

/**
 * Sticky banner that shows:
 * - Offline: stays visible until reconnected
 * - Online + syncing: shows sync progress
 * - Online + done: auto-dismisses after a short delay
 *
 * Props:
 *   onlineStatus  boolean
 *   syncState     null | { status: 'syncing'|'success'|'error'|'skip', count?: number }
 */
function NetworkStatusBanner({ onlineStatus, syncState }) {
  const [visible, setVisible] = useState(false);
  const [isOnline, setIsOnline] = useState(onlineStatus);
  const timerRef = useRef(null);
  const firstRender = useRef(true);

  // ── React to online / offline transitions ────────────────────────────────
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      if (!onlineStatus) {
        setIsOnline(false);
        setVisible(true);
      }
      return;
    }

    clearTimeout(timerRef.current);
    setIsOnline(onlineStatus);
    setVisible(true);

    if (onlineStatus) {
      // Fallback dismiss: fires only if sync never starts (e.g. no token).
      // The syncState effect below will cancel this as soon as syncing begins.
      timerRef.current = setTimeout(() => setVisible(false), 3000);
    }
    // offline banner stays until reconnected — no timer

    return () => clearTimeout(timerRef.current);
  }, [onlineStatus]);

  // ── React to sync-state changes while online ──────────────────────────────
  useEffect(() => {
    if (!onlineStatus) return; // offline banner is unaffected by sync state

    clearTimeout(timerRef.current);

    if (!syncState || syncState.status === 'syncing') {
      // Actively syncing or just came online — keep banner visible, no timer
      return;
    }

    // Sync finished — auto-dismiss
    const delay =
      syncState.status === 'error'
        ? 6000 // show errors a bit longer
        : syncState.status === 'success' && (syncState.count ?? 0) > 0
          ? 4000 // success with records synced
          : 2500; // success with 0 records or skip

    timerRef.current = setTimeout(() => setVisible(false), delay);
    return () => clearTimeout(timerRef.current);
  }, [syncState, onlineStatus]);

  if (!visible) return null;

  // ── Determine banner text & colour ────────────────────────────────────────
  let text;
  let bg;

  if (!isOnline) {
    text = '⚠ Mất kết nối – đang ở chế độ ngoại tuyến';
    bg = '#e65100';
  } else if (syncState?.status === 'syncing') {
    text = '↻ Đang đồng bộ dữ liệu lên máy chủ…';
    bg = '#1565c0';
  } else if (syncState?.status === 'success' && (syncState.count ?? 0) > 0) {
    text = `✓ Đồng bộ thành công: ${syncState.count} vé`;
    bg = '#2e7d32';
  } else if (syncState?.status === 'error') {
    text = '⚠ Đồng bộ thất bại – sẽ tự thử lại';
    bg = '#b71c1c';
  } else {
    text = '✓ Đã kết nối mạng trở lại';
    bg = '#2e7d32';
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 90,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.5rem 1rem',
        background: bg,
        color: '#fff',
        fontSize: '0.85rem',
        fontWeight: 500,
        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
        animation: 'slideDown 0.25s ease',
        transition: 'background 0.3s ease',
      }}
    >
      <span>{text}</span>
      <button
        onClick={() => setVisible(false)}
        aria-label="Đóng thông báo"
        style={{
          background: 'none',
          border: 'none',
          color: '#fff',
          cursor: 'pointer',
          fontSize: '1rem',
          padding: '0 0 0 0.75rem',
          opacity: 0.85,
          lineHeight: 1,
        }}
      >
				✕
      </button>
    </div>
  );
}

export default NetworkStatusBanner;
