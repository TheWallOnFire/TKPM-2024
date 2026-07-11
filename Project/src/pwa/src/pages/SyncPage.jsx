import { useState, useEffect } from 'react';
import { getApiUrl } from '../config';
import { getAuthToken, clearTickets, addTickets, getOutboxAll, syncOutbox, addGuests, syncOutboxGuests, getOutboxGuestsAll } from '../db/indexedDB';

export default function SyncPage({ onlineStatus, selectedConcert, onRefreshBadge }) {
  const [updateTime, setUpdateTime] = useState('-');
  const [updateCount, setUpdateCount] = useState(0);
  const [syncTime, setSyncTime] = useState('-');
  const [syncCount, setSyncCount] = useState(0);
  const [guestTime, setGuestTime] = useState('-');
  const [guestCount, setGuestCount] = useState(0);
  
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      const items = await getOutboxAll();
      const guestItems = await getOutboxGuestsAll();
      setSyncCount(items.length + (guestItems ? guestItems.length : 0));
    };
    fetchStats();
  }, [onRefreshBadge]);

  const handleUpdateTickets = async () => {
    if (!onlineStatus) {
      alert('Vui lòng kết nối mạng để tải danh sách vé!');
      return;
    }
    setIsUpdating(true);
    try {
      await clearTickets();
      const token = await getAuthToken();
      const res = await fetch(`${getApiUrl()}/api/checkin/offline-bundle/${selectedConcert.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.tickets) {
        const ticketsToSave = data.tickets.map(t => ({
          id: t.id,
          qr_code: t.qrCode,
          status: t.status,
          checked_in_at: t.checkedInAt,
          name: t.ticketType?.name || ''
        }));
        await addTickets(ticketsToSave);
        setUpdateCount(ticketsToSave.length);
        setUpdateTime(new Date().toLocaleTimeString('vi-VN'));
        alert(`Cập nhật thành công ${ticketsToSave.length} vé!`);
      } else {
        throw new Error(data.error || 'Failed to fetch bundle');
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi cập nhật vé: ' + err.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSyncOutbox = async () => {
    if (!onlineStatus) {
      alert('Vui lòng kết nối mạng để đồng bộ!');
      return;
    }
    setIsSyncing(true);
    try {
      const token = await getAuthToken();
      const syncedCount = await syncOutbox(token, getApiUrl());
      const syncedGuests = await syncOutboxGuests(token, getApiUrl());
      setSyncTime(new Date().toLocaleTimeString('vi-VN'));
      if (onRefreshBadge) onRefreshBadge();
      alert(`Đã đồng bộ ${syncedCount} vé và ${syncedGuests} trạng thái khách mời lên server thành công!`);
    } catch (err) {
      console.error(err);
      alert('Lỗi đồng bộ: ' + err.message);
    } finally {
      setIsSyncing(false);
      const items = await getOutboxAll();
      const guestItems = await getOutboxGuestsAll();
      setSyncCount(items.length + (guestItems ? guestItems.length : 0));
    }
  };

  const handleFetchGuests = async () => {
    if (!onlineStatus) {
      alert('Vui lòng kết nối mạng để tải danh sách khách mời!');
      return;
    }
    if (!selectedConcert) {
      alert('Vui lòng chọn concert trước!');
      return;
    }
    try {
      const token = await getAuthToken();
      const res = await fetch(`${getApiUrl()}/api/concerts/${selectedConcert.id}/guests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        if (data.guests) {
          await addGuests(data.guests);
        }
        setGuestTime(new Date().toLocaleTimeString('vi-VN'));
        setGuestCount(data.guests ? data.guests.length : 0);
        alert(`Đã tải thành công ${data.guests ? data.guests.length : 0} khách mời!`);
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi tải khách mời: ' + err.message);
    }
  };

  return (
    <div style={styles.page}>
      <h2 style={{marginTop: 0}}>Đồng bộ dữ liệu</h2>
      
      <div style={{ ...styles.card, borderLeft: onlineStatus ? '4px solid var(--success-color)' : '4px solid var(--error-color)' }}>
        <strong>Trạng thái mạng: </strong>
        <span style={{ color: onlineStatus ? 'var(--success-color)' : 'var(--error-color)', fontWeight: 'bold' }}>
          {onlineStatus ? 'Online' : 'Offline'}
        </span>
      </div>

      <div style={styles.card}>
        <h3>Tải danh sách vé (Update)</h3>
        <p>Tải toàn bộ vé mới nhất từ Server về máy để soát vé ngoại tuyến.</p>
        <div style={styles.stats}>
          <span>Lần cập nhật cuối: <strong>{updateTime}</strong></span>
          <span>Số lượng: <strong>{updateCount}</strong> vé</span>
        </div>
        <button style={styles.primaryBtn} onClick={handleUpdateTickets} disabled={isUpdating}>
          {isUpdating ? 'Đang tải...' : '📥 Cập nhật vé hoạt động'}
        </button>
      </div>

      <div style={styles.card}>
        <h3>Đồng bộ lên máy chủ (Sync)</h3>
        <p>Đẩy những dữ liệu bạn đã làm (trong lúc offline) lên máy chủ.</p>
        <div style={styles.stats}>
          <span>Lần đồng bộ cuối: <strong>{syncTime}</strong></span>
          <span>Đang chờ đồng bộ: <strong>{syncCount}</strong></span>
        </div>
        <button style={styles.secondaryBtn} onClick={handleSyncOutbox} disabled={isSyncing}>
          {isSyncing ? 'Đang đồng bộ...' : '📤 Đồng bộ lên Server'}
        </button>
      </div>

      <div style={styles.card}>
        <h3>Danh sách khách mời</h3>
        <p>Tải trước thông tin khách mời để kiểm tra ngoại tuyến.</p>
        <div style={styles.stats}>
          <span>Lần tải cuối: <strong>{guestTime}</strong></span>
          <span>Số lượng khách: <strong>{guestCount}</strong></span>
        </div>
        <button style={styles.outlineBtn} onClick={handleFetchGuests}>
          👥 Tải danh sách khách mời
        </button>
      </div>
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
  card: {
    background: 'var(--surface-color)',
    padding: '1rem',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  stats: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    background: 'var(--surface-elevated)',
    padding: '0.5rem',
    borderRadius: '8px'
  },
  primaryBtn: {
    padding: '0.75rem',
    background: 'var(--primary-color)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  secondaryBtn: {
    padding: '0.75rem',
    background: 'var(--success-color)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  outlineBtn: {
    padding: '0.75rem',
    background: 'transparent',
    color: 'var(--primary-color)',
    border: '1px solid var(--primary-color)',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
  }
};
