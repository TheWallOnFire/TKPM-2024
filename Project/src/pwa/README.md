Here’s a draft `README.md` for the `pwa/` directory, focused on **undo tasks** for the check-in system:

---

# PWA Check-in System: Undo Tasks Guide  

This `README.md` outlines the undo functionality and related tasks available in the **Check-in PWA** (`pwa/`), which allows venue staff to verify tickets offline using QR codes and IndexedDB.  

---

## 🔁 Undo Tasks Supported  

The PWA includes undo capabilities to reverse recent actions, ensuring flexibility during check-in operations. Below are the supported undo tasks:

### 1. **Undo Check-in (Remove Ticket)**  
- **Purpose**: Remove a ticket from the check-in list if it was mistakenly scanned.  
- **How to Use**:  
  - Navigate to the **"Scanned Tickets"** screen.  
  - Long-press a ticket entry → Select **"Undo Check-in"**.  
  - Confirmed deletion from IndexedDB and local sync cache.  

### 2. **Undo Sync Operation**  
- **Purpose**: Revert changes made during a background sync with the backend.  
- **How to Use**:  
  - Go to the **"Sync Status"** screen.  
  - Toggle **"Rollback Last Sync"** (requires admin permissions).  
  - All changes from the last sync cycle will be reverted.  

### 3. **Clear Recent Check-ins**  
- **Purpose**: Delete the last `X` check-ins (configurable in `db.js`).  
- **How to Use**:  
  - Admin-only action under **Settings > Maintenance**.  
  - Deletes entries from IndexedDB and local history.  

### 4. **Revert Payment Failure (Manual)**  
- **Purpose**: Undo a failed payment for a checked-in ticket.  
- **How to Use**:  
  - Admin action in the **"Tickets"** admin dashboard.  
  - Remove payment record and mark ticket as unchecked-in.  

---

## 🛠️ How to Implement/Enable Undo Tasks  

### For Developers:  
1. **Database Logic**:  
   - Ensure `IndexedDB` stores a transaction ID or timestamp for each check-in.  
   - Use soft-deletes or versioning in the `checkin_history` table (Prisma schema in `src/data/schema`).  
   - Example:  
     ```javascript
     // db.js - Example undo logic
     async function undoLastCheckin(userId) {
       const tx = await db.transaction('checkins', 'readwrite');
       const checkins = await tx.get('checkins').getAll();
       if (checkins.length > 0) {
         await tx.delete('checkins', checkins[0].id);
       }
     }
     ```  

2. **Frontend UI**:  
   - Add undo buttons/swipe gestures in the **"Scanned Tickets"** and **"Sync Status"** screens.  
   - Example:  
     ```jsx
     // components/ScannedTickets.js
     {ticket.checkins.map(checkin => (
       <li key={checkin.id}>
         <button onClick={() => undoCheckin(checkin.id)}>Undo</button>
       </li>
     ))}
     ```  

3. **Service Worker Sync**:  
   - Enable offline undo by storing pending undo actions in the service worker cache.  

---

## 📦 Testing Undo Functionality  

1. **Local Development**:  
   - Start the PWA with:  
     ```bash
     docker compose restart pwa
     ```  
   - Navigate to `http://localhost:3001`.  
   - Simulate a check-in, then test the undo button.  

2. **Postman Testing**:  
   - Use the `TicketBox.postman_collection.json` to:  
     - POST a fake check-in (admin route).  
     - DELETE the check-in via admin API to simulate undo.  

---

## 📌 Notes  
- Undo tasks are **client-side** (IndexedDB) and **server-side** (backend rollback).  
- For critical operations, ensure backups are configured or seeded properly via Prisma (`src/data/seed`).  

--- 

This guide ensures users or developers can effectively implement and test undo functionality in the PWA check-in system. Let me know if you need adjustments to the tasks or implementation details!
