const DB_NAME = 'ticketbox_pwa_db';
const DB_VERSION = 1;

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
    };
  });
}

export async function addTickets(tickets) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['tickets'], 'readwrite');
    const store = transaction.objectStore('tickets');
    
    tickets.forEach(ticket => {
      store.put(ticket);
    });

    transaction.oncomplete = () => resolve(true);
    transaction.onerror = (e) => reject(e.target.error);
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
        if (cursor.value.qr_code === qrCode) {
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
            synced: false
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
