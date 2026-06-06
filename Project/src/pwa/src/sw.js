import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { clientsClaim } from 'workbox-core';

// Claim open clients immediately so updates take effect without a page reload
clientsClaim();

// ── Precaching ────────────────────────────────────────────────────────────────
// vite-plugin-pwa replaces self.__WB_MANIFEST with the correct hashed asset list
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// ── Routing ───────────────────────────────────────────────────────────────────
// SPA navigation: try network first, fall back to cached index.html
registerRoute(
  new NavigationRoute(
    new NetworkFirst({
      cacheName: 'navigation',
      plugins: [new ExpirationPlugin({ maxEntries: 10 })],
    })
  )
);

// API responses: network-first with a 1-hour offline cache
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new NetworkFirst({
    cacheName: 'api-cache',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 60 * 60, maxEntries: 100 }),
    ],
  })
);

// Static assets (fonts, icons, images): cache-first
registerRoute(
  ({ request }) =>
    request.destination === 'font' ||
    request.destination === 'image',
  new CacheFirst({
    cacheName: 'static-assets',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 7 * 24 * 60 * 60, maxEntries: 60 }),
    ],
  })
);

// ── Lifecycle ─────────────────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ── Background Sync ───────────────────────────────────────────────────────────
const SYNC_TAG = 'sync-checkins';

self.addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(runOutboxSync());
  }
});

/**
 * Reads the outbox from IndexedDB and POSTs all pending records to
 * /api/checkin/sync. Removes acknowledged records on success.
 * If no auth token is stored in the meta store, signals app windows to
 * perform the sync from the app layer instead.
 */
async function runOutboxSync() {
  const db = await openTicketDB();
  const outbox = await readAllOutbox(db);
  if (!outbox.length) return;

  const token = await readMeta(db, 'authToken');
  if (!token) {
    // Auth token not yet persisted to IDB — ask any open window to sync
    const clients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    clients.forEach((c) => c.postMessage({ type: 'REQUEST_APP_SYNC' }));
    return;
  }

  const apiBase = new URL(self.location.href).origin;
  const records = outbox.map((item) => ({
    qrCode: item.qr_code,
    checkedAt: item.checked_at,
    deviceId: item.checker_id,
  }));

  const response = await fetch(`${apiBase}/api/checkin/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ records }),
  });

  // Throw on failure so the browser retries via Background Sync
  if (!response.ok) {
    throw new Error(`[SW] Sync failed with HTTP ${response.status}`);
  }

  const { results = [] } = await response.json();

  const processed = new Set(
    results
      .filter(
        (r) => r.status === 'SUCCESS' || r.status === 'ALREADY_CHECKED_IN'
      )
      .map((r) => r.qrCode)
  );

  const toDelete = outbox.filter((item) => processed.has(item.qr_code));
  if (toDelete.length > 0) {
    await removeOutboxItems(db, toDelete.map((i) => i.sync_id));
    const clients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    clients.forEach((c) =>
      c.postMessage({ type: 'SYNC_COMPLETE', synced: toDelete.length })
    );
  }
}

// ── IndexedDB helpers (SW context — no external library) ─────────────────────

const DB_NAME = 'ticketbox_pwa_db';
const DB_VERSION = 2;

function openTicketDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('tickets')) {
        db.createObjectStore('tickets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', {
          keyPath: 'sync_id',
          autoIncrement: true,
        });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
  });
}

function readAllOutbox(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readonly');
    const req = tx.objectStore('outbox').getAll();
    req.onsuccess = (e) => resolve(e.target.result ?? []);
    req.onerror = (e) => reject(e.target.error);
  });
}

function readMeta(db, key) {
  return new Promise((resolve) => {
    const tx = db.transaction('meta', 'readonly');
    const req = tx.objectStore('meta').get(key);
    req.onsuccess = (e) => resolve(e.target.result?.value ?? null);
    req.onerror = () => resolve(null);
  });
}

function removeOutboxItems(db, keys) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite');
    const store = tx.objectStore('outbox');
    keys.forEach((k) => store.delete(k));
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}
