# TicketBox Backend: Offline Check-in Synchronization Flow

This document details how the TicketBox system handles ticket verification, especially focusing on the PWA (Progressive Web App) offline check-in capability.

## 1. Initial State & Setup
1. **Checker Login**: Event staff log into the system with a `CHECKER` role.
2. **Local Storage (IndexedDB)**: Upon opening the PWA, the app fetches the latest snapshot of valid tickets for the specific concert from the backend and stores them locally in IndexedDB.
3. **Socket Connection**: The PWA attempts to establish a real-time `Socket.IO` connection with the backend.

## 2. Online Mode (Live Checking)
1. **Scan QR**: The checker scans a ticket QR code.
2. **API Verification**: If there is an active internet connection, the PWA sends a `POST /api/checkin` request to the backend.
3. **Validation**: The backend checks the database to see if the ticket is valid, belongs to the concert, and hasn't been checked in yet.
4. **Update Status**: If valid, the ticket status changes to `CHECKED_IN`, the timestamp is recorded, and the backend sends a success response.
5. **Real-time Broadcast**: The backend emits a Socket.IO event to all other connected checker devices, telling them that this specific ticket ID has been consumed, preventing double entry at different gates.

## 3. Offline Mode
1. **Network Drop**: If the internet connection is lost, the PWA switches to offline mode.
2. **Local Validation**: When a QR code is scanned, the PWA queries its local IndexedDB to verify the ticket.
3. **Local Queue**: If the ticket is valid locally, the PWA marks it as checked in within its local database and pushes the check-in event (Ticket ID, Timestamp, Checker ID) into a sync queue.

## 4. Conflict Resolution & Sync (Back Online)
1. **Reconnection**: When the internet connection is restored, the PWA detects the network change.
2. **Bulk Upload**: The PWA sends the queued check-in events to a batch endpoint on the backend.
3. **Conflict Resolution**: The backend processes the batch:
   - It compares the timestamps of the offline check-ins with the current database state.
   - **Case A**: Ticket was unused in the DB. The backend accepts the offline check-in and updates the DB.
   - **Case B**: Ticket was checked in by *another* checker while this device was offline. The backend applies a "Last Write Wins" or "First Scan Wins" strategy (depending on strictness settings), but typically, the very first valid scan time is kept as the true entry time.
4. **Resync**: After processing the queue, the backend sends an updated ticket state snapshot back to the PWA so its IndexedDB matches the source of truth.
