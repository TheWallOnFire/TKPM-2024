import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { syncOutbox, getAuthToken } from './db/indexedDB.js';
import { getApiUrl } from './config.js';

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
    triggerAppSync();
  }

  if (type === 'SYNC_COMPLETE') {
    // SW completed a background sync — notify the UI
    window.dispatchEvent(new CustomEvent('pwa:sync-complete', { detail: { count: synced ?? 0 } }));
  }
});

// ── Auto-sync with exponential-backoff retry ──────────────────────────────────
const RETRY_DELAYS = [5_000, 15_000, 45_000]; // 5 s → 15 s → 45 s

async function triggerAppSync(retryCount = 0) {
  // Signal the UI that a sync attempt is in progress (first attempt only)
  if (retryCount === 0) {
    window.dispatchEvent(new CustomEvent('pwa:sync-start'));
  }

  try {
    const token = await getAuthToken();
    if (!token) {
      // Not authenticated — cancel the syncing indicator silently
      window.dispatchEvent(new CustomEvent('pwa:sync-skip'));
      return;
    }

    const count = await syncOutbox(token, getApiUrl());
    window.dispatchEvent(new CustomEvent('pwa:sync-complete', { detail: { count } }));
  } catch (err) {
    // TypeError = network unreachable; retry with backoff
    const isNetworkError = err instanceof TypeError || !navigator.onLine;
    if (isNetworkError && retryCount < RETRY_DELAYS.length) {
      setTimeout(() => triggerAppSync(retryCount + 1), RETRY_DELAYS[retryCount]);
    } else {
      window.dispatchEvent(new CustomEvent('pwa:sync-error', { detail: { message: err.message } }));
    }
  }
}
