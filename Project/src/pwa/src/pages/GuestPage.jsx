import { useState, useEffect, useCallback } from 'react';
import { getApiUrl } from '../config';
import { getAuthToken, getAllGuests, toggleGuestOffline, addGuests } from '../db/indexedDB';

export default function GuestPage({ selectedConcert, onlineStatus }) {
  const [guests, setGuests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchGuests = useCallback(async () => {
    if (!selectedConcert) return;
    setIsLoading(true);
    try {
      // Always load from local DB first for fast rendering
      const localGuests = await getAllGuests();
      if (localGuests && localGuests.length > 0) {
        setGuests(localGuests);
      }

      if (onlineStatus) {
        const token = await getAuthToken();
        const res = await fetch(`${getApiUrl()}/api/concerts/${selectedConcert.id}/guests`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (res.ok && data.guests) {
          setGuests(data.guests);
          // Tự động lưu vào vùng nhớ (IndexedDB) để dùng khi offline
          try {
            await addGuests(data.guests);
          } catch (e) {
            console.error('Failed to cache guests', e);
          }
        }
      }
    } catch (err) {
      console.error('Error loading guests:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedConcert, onlineStatus]);

  useEffect(() => {
    fetchGuests();
  }, [fetchGuests]);

  const handleToggle = async (guest) => {
    const newStatus = !guest.isConfirmed;
    
    // Optimistic UI update
    setGuests(prev => prev.map(g => g.id === guest.id ? { ...g, isConfirmed: newStatus } : g));

    try {
      if (onlineStatus) {
        const token = await getAuthToken();
        const res = await fetch(`${getApiUrl()}/api/concerts/${selectedConcert.id}/guests/${guest.id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}` 
          },
          body: JSON.stringify({ isConfirmed: newStatus })
        });
        if (!res.ok) throw new Error('Cập nhật thất bại');
      }

      // Save to local offline queue always, so SyncPage can sync it if offline
      await toggleGuestOffline(guest.id, newStatus, selectedConcert.id);
      
    } catch (err) {
      console.error(err);
      // If error and online, revert
      if (onlineStatus) {
        setGuests(prev => prev.map(g => g.id === guest.id ? { ...g, isConfirmed: !newStatus } : g));
        alert('Lỗi cập nhật. Vui lòng thử lại.');
      }
    }
  };

  return (
    <div style={styles.page}>
      <h2 style={{marginTop: 0}}>Danh sách Khách mời</h2>
      
      {!onlineStatus && <div style={styles.offlineWarning}>Mạng ngắt kết nối. Mọi thao tác sẽ được lưu tạm ngoại tuyến và cần đồng bộ sau.</div>}

      {isLoading ? (
        <p>Đang tải danh sách...</p>
      ) : guests.length === 0 ? (
        <p>Chưa có danh sách khách mời. Hãy vào Tab Đồng bộ để tải dữ liệu.</p>
      ) : (
        <div style={styles.list}>
          {guests.map((g) => (
            <div key={g.id} style={styles.card}>
              <strong>{g.name}</strong>
              <div style={styles.toggleContainer}>
                <span style={{ fontSize: '0.8rem', color: g.isConfirmed ? 'var(--success-color)' : 'var(--text-secondary)' }}>
                  {g.isConfirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}
                </span>
                <label className="switch" style={{ marginLeft: '0.5rem' }}>
                  <input type="checkbox" checked={g.isConfirmed} onChange={() => handleToggle(g)} />
                  <span className="slider round"></span>
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* Simple toggle CSS since we don't have a global toggle component yet */}
      <style>{`
        .switch {
          position: relative;
          display: inline-block;
          width: 34px;
          height: 20px;
        }
        .switch input { 
          opacity: 0;
          width: 0;
          height: 0;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: #ccc;
          transition: .4s;
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 12px;
          width: 12px;
          left: 4px;
          bottom: 4px;
          background-color: white;
          transition: .4s;
        }
        input:checked + .slider {
          background-color: var(--success-color);
        }
        input:checked + .slider:before {
          transform: translateX(14px);
        }
        .slider.round {
          border-radius: 34px;
        }
        .slider.round:before {
          border-radius: 50%;
        }
      `}</style>
    </div>
  );
}

const styles = {
  page: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  card: {
    background: 'var(--surface-color)',
    padding: '1rem',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleContainer: {
    display: 'flex',
    alignItems: 'center',
  }
};
