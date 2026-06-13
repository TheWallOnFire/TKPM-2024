const DB_NAME = 'ticketbox_pwa_db';
const DB_VERSION = 2; // bumped to add 'meta' store

export function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('IndexedDB open error:', event.target.error);
      reject(event.target.error);
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Store list of valid tickets downloaded from server
      if (!db.objectStoreNames.contains('tickets')) {
        db.createObjectStore('tickets', { keyPath: 'id' });
      }

      // Store offline scanned logs to be synchronized later
      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', { keyPath: 'sync_id', autoIncrement: true });
      }

      // Key-value store for app metadata (e.g. auth token for SW background sync)
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
  });
}

export async function addTickets(tickets) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['tickets'], 'readwrite');
    const store = transaction.objectStore('tickets');

    tickets.forEach((ticket) => {
      store.put(ticket);
    });

    transaction.oncomplete = () => resolve(true);
    transaction.onerror = (e) => reject(e.target.error);
  });
}

export async function clearTickets() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['tickets'], 'readwrite');
    const store = transaction.objectStore('tickets');
    const request = store.clear();
    
    request.onsuccess = () => resolve(true);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function checkInTicketOffline(qrCode, checkerId) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['tickets', 'outbox'], 'readwrite');
    const ticketStore = transaction.objectStore('tickets');
    const outboxStore = transaction.objectStore('outbox');

    // Simple index lookup by qrCode (we iterate for simplicity in mock)
    const request = ticketStore.openCursor();
    let found = false;

    request.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        if (cursor.value.qr_code === qrCode || cursor.value.id === qrCode) {
          found = true;
          const ticket = cursor.value;

          if (ticket.status === 'USED') {
            reject(new Error('TICKET_ALREADY_USED'));
            return;
          }

          // Mark as USED locally
          ticket.status = 'USED';
          ticket.checked_in_at = new Date().toISOString();
          cursor.update(ticket);

          // Add to sync outbox queue
          outboxStore.add({
            ticket_id: ticket.id,
            qr_code: qrCode,
            checked_at: new Date().toISOString(),
            checker_id: checkerId,
            synced: false,
          });

          resolve(ticket);
          return;
        }
        cursor.continue();
      } else {
        if (!found) {
          reject(new Error('TICKET_NOT_FOUND'));
        }
      }
    };

    request.onerror = (e) => reject(e.target.error);
  });
}

// ── Meta store helpers ────────────────────────────────────────────────────────

/**
 * Persists a value into the meta store so the service worker can read it
 * during background sync (e.g. the JWT auth token).
 */
export async function setMeta(key, value) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function getMeta(key) {
  const db = await initDB();
  return new Promise((resolve) => {
    const tx = db.transaction('meta', 'readonly');
    const req = tx.objectStore('meta').get(key);
    req.onsuccess = (e) => resolve(e.target.result?.value ?? null);
    req.onerror = () => resolve(null);
  });
}

/** Convenience wrappers for the auth token used by background sync */
export const setAuthToken = (token) => setMeta('authToken', token);
export const getAuthToken = () => getMeta('authToken');

// ── App-layer outbox sync (fallback when SW has no token) ────────────────────

/**
 * Reads all pending outbox records, POSTs them to /api/checkin/sync,
 * and removes acknowledged entries from IndexedDB.
 *
 * Call this from the app when coming back online or when the SW sends
 * a REQUEST_APP_SYNC message.
 *
 * @param {string} token  JWT auth token
 * @param {string} apiBase  API origin (defaults to window.location.origin)
 * @returns {Promise<number>} Number of records successfully synced
 */
export async function syncOutbox(token, apiBase = window.location.origin) {
  const db = await initDB();

  const outbox = await new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readonly');
    const req = tx.objectStore('outbox').getAll();
    req.onsuccess = (e) => resolve(e.target.result ?? []);
    req.onerror = (e) => reject(e.target.error);
  });

  if (!outbox.length) return 0;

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

  if (!response.ok) {
    throw new Error(`Sync failed: HTTP ${response.status}`);
  }

  const { results = [] } = await response.json();

  const processed = new Set(results.filter((r) => r.status === 'SUCCESS' || r.status === 'ALREADY_CHECKED_IN').map((r) => r.qrCode));

  const keysToDelete = outbox.filter((item) => processed.has(item.qr_code)).map((item) => item.sync_id);

  if (keysToDelete.length > 0) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('outbox', 'readwrite');
      const store = tx.objectStore('outbox');
      keysToDelete.forEach((k) => store.delete(k));
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  return keysToDelete.length;
}

// ── Read helpers for UI ───────────────────────────────────────────────────────

/** Returns all pending (not-yet-synced) records from the outbox store. */
export async function getOutboxAll() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readonly');
    const req = tx.objectStore('outbox').getAll();
    req.onsuccess = (e) => resolve(e.target.result ?? []);
    req.onerror = (e) => reject(e.target.error);
  });
}

/** Returns all tickets from the local store that have been marked as USED. */
export async function getCheckedInTickets() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tickets', 'readonly');
    const req = tx.objectStore('tickets').getAll();
    req.onsuccess = (e) => resolve((e.target.result ?? []).filter((t) => t.status === 'USED'));
    req.onerror = (e) => reject(e.target.error);
  });
}
