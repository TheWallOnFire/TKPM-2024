import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { 
  initDB, 
  addTickets, 
  clearTickets, 
  checkInTicketOffline, 
  getOutboxAll, 
  getCheckedInTickets 
} from '../src/db/indexedDB.js';

describe('PWA Offline Ticket Scan (indexedDB)', () => {
  beforeEach(async () => {
    const db = await initDB();
    await new Promise((resolve) => {
      const tx = db.transaction(['tickets', 'outbox', 'meta'], 'readwrite');
      tx.objectStore('tickets').clear();
      tx.objectStore('outbox').clear();
      tx.objectStore('meta').clear();
      tx.oncomplete = resolve;
    });
  });

  it('should initialize the database with correct object stores', async () => {
    const db = await initDB();
    expect(db.objectStoreNames.contains('tickets')).toBe(true);
    expect(db.objectStoreNames.contains('outbox')).toBe(true);
    expect(db.objectStoreNames.contains('meta')).toBe(true);
  });

  it('should add tickets and clear tickets successfully', async () => {
    const mockTickets = [
      { id: 't1', qr_code: 'QR1', status: 'VALID' },
      { id: 't2', qr_code: 'QR2', status: 'VALID' }
    ];
    
    await addTickets(mockTickets);
    let db = await initDB();
    let tx = db.transaction('tickets', 'readonly');
    let countReq = tx.objectStore('tickets').count();
    let count = await new Promise(r => { countReq.onsuccess = (e) => r(e.target.result); });
    expect(count).toBe(2);

    await clearTickets();
    tx = db.transaction('tickets', 'readonly');
    countReq = tx.objectStore('tickets').count();
    count = await new Promise(r => { countReq.onsuccess = (e) => r(e.target.result); });
    expect(count).toBe(0);
  });

  it('should successfully check in a valid ticket offline and add to outbox', async () => {
    const mockTickets = [
      { id: 't1', qr_code: 'VALID-QR', status: 'VALID' }
    ];
    await addTickets(mockTickets);
    
    const checkerId = 'checker-123';
    
    const result = await checkInTicketOffline('VALID-QR', checkerId);
    
    expect(result.id).toBe('t1');
    expect(result.status).toBe('USED');
    expect(result.checked_in_at).toBeDefined();

    // Verify it was added to the outbox
    const outbox = await getOutboxAll();
    expect(outbox.length).toBe(1);
    expect(outbox[0].qr_code).toBe('VALID-QR');
    expect(outbox[0].checker_id).toBe(checkerId);
    expect(outbox[0].synced).toBe(false);

    // Verify it is in the checked-in list
    const checkedInTickets = await getCheckedInTickets();
    expect(checkedInTickets.length).toBe(1);
    expect(checkedInTickets[0].qr_code).toBe('VALID-QR');
  });

  it('should throw an error if the ticket is already used', async () => {
    const mockTickets = [
      { id: 't2', qr_code: 'USED-QR', status: 'USED' }
    ];
    await addTickets(mockTickets);
    
    await expect(checkInTicketOffline('USED-QR', 'checker-123'))
      .rejects
      .toThrow('TICKET_ALREADY_USED');
      
    // Outbox should not increase
    const outbox = await getOutboxAll();
    expect(outbox.length).toBe(0);
  });

  it('should throw an error if ticket does not exist', async () => {
    await expect(checkInTicketOffline('UNKNOWN-QR', 'checker-123'))
      .rejects
      .toThrow('TICKET_NOT_FOUND');
  });
});
