const DB_NAME = 'ticketbox_pwa_db';
const DB_VERSION = 3; // bumped to add guests and outbox_guests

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

      if (!db.objectStoreNames.contains('tickets')) {
        db.createObjectStore('tickets', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', { keyPath: 'sync_id', autoIncrement: true });
      }

      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains('guests')) {
        db.createObjectStore('guests', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('outbox_guests')) {
        db.createObjectStore('outbox_guests', { keyPath: 'sync_id', autoIncrement: true });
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

  // Xóa khỏi outbox tất cả các vé đã được server phản hồi, kể cả lỗi (ERROR) 
  // vì nếu server trả về ERROR (như Ticket not found, Order not paid), việc gửi lại sẽ bị kẹt vĩnh viễn
  const processed = new Set(results.map((r) => r.qrCode));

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

// ================= CLEAR ALL DATA =================

export async function clearAllData() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['tickets', 'outbox', 'guests', 'outbox_guests'], 'readwrite');
    
    transaction.objectStore('tickets').clear();
    transaction.objectStore('outbox').clear();
    transaction.objectStore('guests').clear();
    transaction.objectStore('outbox_guests').clear();
    
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = (e) => reject(e.target.error);
  });
}

// ================= GUESTS =================

export async function addGuests(guests) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['guests'], 'readwrite');
    const store = transaction.objectStore('guests');
    store.clear(); // Clear existing guests before adding new
    guests.forEach((guest) => {
      store.put(guest);
    });
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = (e) => reject(e.target.error);
  });
}

export async function getAllGuests() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['guests'], 'readonly');
    const store = transaction.objectStore('guests');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function toggleGuestOffline(guestId, isConfirmed, concertId) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['guests', 'outbox_guests'], 'readwrite');
    const guestStore = transaction.objectStore('guests');
    const outboxStore = transaction.objectStore('outbox_guests');

    const request = guestStore.get(guestId);
    request.onsuccess = () => {
      const guest = request.result;
      if (guest) {
        guest.isConfirmed = isConfirmed;
        guestStore.put(guest);
      }

      outboxStore.put({
        guest_id: guestId,
        isConfirmed: isConfirmed,
        concert_id: concertId,
        updated_at: new Date().toISOString()
      });
      resolve(true);
    };
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function getOutboxGuestsAll() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['outbox_guests'], 'readonly');
    const store = transaction.objectStore('outbox_guests');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function clearOutboxGuest(syncId) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['outbox_guests'], 'readwrite');
    const store = transaction.objectStore('outbox_guests');
    const request = store.delete(syncId);
    request.onsuccess = () => resolve(true);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function syncOutboxGuests(token, apiUrl) {
  const items = await getOutboxGuestsAll();
  if (!items || items.length === 0) return 0;

  // We should group by concertId, but since it's likely a single concert offline, we iterate
  let syncedCount = 0;
  for (const item of items) {
    try {
      const res = await fetch(`${apiUrl}/api/concerts/${item.concert_id}/guests/${item.guest_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isConfirmed: item.isConfirmed }),
      });
      if (res.ok) {
        await clearOutboxGuest(item.sync_id);
        syncedCount++;
      } else {
        console.warn('Guest sync failed for', item.guest_id);
      }
    } catch (err) {
      console.error('Guest sync network error:', err);
    }
  }
  return syncedCount;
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
