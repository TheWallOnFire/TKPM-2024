import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { registerSW } from 'virtual:pwa-register';
import { syncOutbox, getAuthToken } from './db/indexedDB.js';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// ── Service Worker registration (managed by vite-plugin-pwa) ─────────────────
const updateSW = registerSW({
  // Called when a new SW version is waiting; prompt the user before applying
  onNeedRefresh() {
    if (confirm('Phiên bản mới đã sẵn sàng. Cập nhật ngay?')) {
      updateSW(true);
    }
  },
  onOfflineReady() {
    console.log('[PWA] App sẵn sàng hoạt động ngoại tuyến.');
  },
  onRegisteredSW(_swUrl, swRegistration) {
    if (!swRegistration) return;

    // ── Online recovery: trigger background sync ──────────────────────────
    window.addEventListener('online', () => {
      // Try native Background Sync API first (works even when app is closed)
      if ('sync' in swRegistration) {
        swRegistration.sync.register('sync-checkins').catch(() => {
          // Background Sync API not available — fall back to app-layer sync
          triggerAppSync();
        });
      } else {
        triggerAppSync();
      }
    });
  },
});

// ── SW → App messages ─────────────────────────────────────────────────────────
navigator.serviceWorker.addEventListener('message', (event) => {
  const { type, synced } = event.data ?? {};

  if (type === 'REQUEST_APP_SYNC') {
    // SW had no auth token stored; the app must perform the sync
    triggerAppSync();
  }

  if (type === 'SYNC_COMPLETE') {
    console.log(`[PWA] Đồng bộ hoàn tất: ${synced} bản ghi đã gửi.`);
  }
});

async function triggerAppSync() {
  try {
    const token = await getAuthToken();
    if (!token) return; // Not authenticated yet
    const count = await syncOutbox(token, import.meta.env.VITE_API_URL);
    if (count > 0) {
      console.log(`[PWA] App-layer sync: ${count} bản ghi đã đồng bộ.`);
    }
  } catch (err) {
    console.warn('[PWA] App-layer sync thất bại:', err.message);
  }
}
