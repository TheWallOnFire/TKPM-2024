import { useState, useEffect, useCallback } from 'react';
import { getAuthToken } from '../db/indexedDB';

function GuestListPage({ onlineStatus, onRefreshBadge, selectedConcert }) {
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGuest, setSelectedGuest] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState(null);
  const [ticketTypes, setTicketTypes] = useState([]);
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState('');
  
  // PWA typically focuses on the "current" concert or a selected one.
  // For the scope of this view, we'll fetch all concerts the user has access to,
  // or just use the search endpoint to search globally.
  // Since we want to display a list, let's fetch recently imported guests via search endpoint with empty query
  // Actually the search endpoint requires a query. Let's use getGuests if concertId is known, 
  // or just rely on search.
  // We can fetch from /api/checkin/search with a generic query or a dedicated endpoint.
  // Let's implement the generic search approach.

  const loadGuestList = useCallback(async () => {
    if (!selectedConcert || !onlineStatus) return;
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/concerts/${selectedConcert.id}/guests?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi tải danh sách khách mời');
      setGuests(data.guests || []);
    } catch (err) {
      console.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedConcert, onlineStatus]);

  const loadConcertTicketTypes = useCallback(async () => {
    if (!selectedConcert) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/concerts/${selectedConcert.id}`);
      const data = await res.json();
      if (res.ok && data.concert && data.concert.ticketTypes) {
        setTicketTypes(data.concert.ticketTypes);
        if (data.concert.ticketTypes.length > 0) {
          setSelectedTicketTypeId(data.concert.ticketTypes[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load ticket types', err);
    }
  }, [selectedConcert]);

  useEffect(() => {
    setSearchQuery('');
    setSelectedGuest(null);
    loadConcertTicketTypes();
    loadGuestList();
  }, [selectedConcert, loadConcertTicketTypes, loadGuestList]);

  const fetchGuests = useCallback(async (query = '') => {
    if (!selectedConcert) return;

    if (!query) {
      await loadGuestList();
      return;
    }

    setLoading(true);
    try {
      const token = await getAuthToken();
      const concertParam = `&concertId=${selectedConcert.id}`;
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/checkin/search?query=${encodeURIComponent(query)}${concertParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi tải danh sách');
      setGuests(data.results || []);
    } catch (err) {
      console.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedConcert, loadGuestList]);

  useEffect(() => {
    fetchGuests(searchQuery);
  }, [searchQuery, fetchGuests]);

  const handleCheckIn = async (qrCode) => {
    if (!onlineStatus) {
      alert('Vui lòng kết nối mạng để check-in khách mời.');
      return;
    }
    setIsProcessing(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/checkin/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ qrCode, concertId: selectedConcert?.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check-in thất bại');
      
      alert(`✅ Check-in thành công cho vé: ${qrCode}`);
      // Refresh the list to reflect status
      fetchGuests(searchQuery);
      onRefreshBadge?.();
      setSelectedGuest(null);
    } catch (err) {
      alert(`❌ Lỗi: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportCSV = async (e) => {
    e.preventDefault();
    if (!importFile) return;
    
    if (!selectedConcert) {
      alert('Chưa chọn sự kiện.');
      return;
    }
    
    if (!selectedTicketTypeId) {
      alert('Vui lòng chọn loại vé (Ticket Type).');
      return;
    }

    setImporting(true);
    setImportMsg(null);
    
    try {
      const token = await getAuthToken();
      const formData = new FormData();
      formData.append('csv', importFile);
      formData.append('ticketTypeId', selectedTicketTypeId);

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/concerts/${selectedConcert.id}/import-guests`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import thất bại');
      
      setImportMsg({ type: 'success', text: data.message });
      setImportFile(null);
    } catch (err) {
      setImportMsg({ type: 'error', text: err.message });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={styles.page}>
      {/* CSV Import Section */}
      <section style={styles.card}>
        <h3 style={styles.sectionTitle}>📤 Upload Guest List (CSV)</h3>
        <form onSubmit={handleImportCSV} style={styles.importForm}>
          <input 
            type="file" 
            accept=".csv" 
            onChange={e => setImportFile(e.target.files[0])} 
            style={styles.fileInput} 
          />
          {ticketTypes.length > 0 && (
            <select 
              value={selectedTicketTypeId}
              onChange={e => setSelectedTicketTypeId(e.target.value)}
              style={styles.selectInput}
            >
              {ticketTypes.map(type => (
                <option key={type.id} value={type.id}>{type.name} - {type.price} VND</option>
              ))}
            </select>
          )}
          <button type="submit" disabled={importing || !importFile || !selectedTicketTypeId} style={styles.primaryBtn}>
            {importing ? 'Đang tải lên...' : 'Import'}
          </button>
        </form>
        {importMsg && (
          <div style={{ ...styles.msg, color: importMsg.type === 'success' ? 'var(--success-color)' : 'var(--error-color)' }}>
            {importMsg.text}
          </div>
        )}
      </section>

      {/* Guest Search & Check-in Section */}
      <section style={styles.card}>
        <h3 style={styles.sectionTitle}>🔍 Tìm Khách Mời</h3>
        <input 
          type="text" 
          placeholder="Nhập tên, số điện thoại..." 
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={styles.searchInput}
        />
        
        <div style={styles.list}>
          {loading ? (
            <p style={styles.infoText}>Đang tải...</p>
          ) : guests.length === 0 ? (
            <p style={styles.infoText}>Nhập từ khóa để tìm khách mời.</p>
          ) : (
            guests.map(guest => (
              <div key={guest.id} style={styles.guestItem} onClick={() => setSelectedGuest(guest)}>
                <div style={styles.avatarPlaceholder}>
                  {guest.avatar ? (
                    <img src={guest.avatar} alt="avatar" style={styles.avatarImg} />
                  ) : (
                    <span style={styles.avatarInitials}>{guest.guestName.charAt(0)}</span>
                  )}
                </div>
                <div style={styles.guestInfo}>
                  <div style={styles.guestName}>{guest.guestName}</div>
                  <div style={styles.guestSub}>{guest.guestPhone} | {guest.ticketType}</div>
                </div>
                <div style={styles.guestStatus}>
                  {guest.status === 'USED' ? (
                    <span style={styles.statusBadgeOk}>Đã vào</span>
                  ) : (
                    <span style={styles.statusBadgePending}>Chưa vào</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Detail Modal */}
      {selectedGuest && (
        <div style={styles.modalOverlay} onClick={() => setSelectedGuest(null)}>
          <div style={styles.modalContent} onClick={e => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>Xác nhận Khách Mời</h3>
            <div style={styles.modalAvatarBox}>
              {selectedGuest.avatar ? (
                <img src={selectedGuest.avatar} alt="avatar" style={styles.modalAvatarImg} />
              ) : (
                <div style={styles.modalAvatarPlaceholder}>
                  {selectedGuest.guestName.charAt(0)}
                </div>
              )}
            </div>
            <div style={styles.modalDetails}>
              <p><strong>Tên:</strong> {selectedGuest.guestName}</p>
              <p><strong>SĐT:</strong> {selectedGuest.guestPhone || 'N/A'}</p>
              <p><strong>Loại vé:</strong> {selectedGuest.ticketType}</p>
              <p><strong>Nhãn hàng:</strong> {selectedGuest.sponsorName || 'N/A'}</p>
              <p><strong>Trạng thái:</strong> {selectedGuest.status === 'USED' ? 'Đã check-in' : 'Chưa check-in'}</p>
            </div>
            
            {selectedGuest.status !== 'USED' && (
              <button 
                onClick={() => handleCheckIn(selectedGuest.qrCode)}
                disabled={isProcessing}
                style={styles.modalCheckInBtn}
              >
                {isProcessing ? 'Đang xử lý...' : 'Xác nhận vào cổng'}
              </button>
            )}
            <button onClick={() => setSelectedGuest(null)} style={styles.modalCancelBtn}>
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    animation: 'fadeIn 0.3s ease-out',
  },
  card: {
    background: 'var(--surface-color)',
    borderRadius: '16px',
    padding: '1rem',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    border: '1px solid var(--border-color)',
  },
  sectionTitle: {
    margin: '0 0 1rem 0',
    fontSize: '1.1rem',
    color: 'var(--primary-color)',
  },
  importForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  fileInput: {
    padding: '0.5rem',
    background: 'var(--surface-elevated)',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
  },
  selectInput: {
    padding: '0.75rem',
    background: 'var(--surface-elevated)',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
    outline: 'none',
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
  msg: {
    marginTop: '0.5rem',
    fontSize: '0.85rem',
    fontWeight: 600,
  },
  searchInput: {
    width: '100%',
    padding: '0.75rem 1rem',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
    background: 'var(--surface-elevated)',
    color: 'var(--text-primary)',
    marginBottom: '1rem',
    outline: 'none',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    maxHeight: '400px',
    overflowY: 'auto',
  },
  guestItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '0.75rem',
    background: 'var(--surface-elevated)',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  avatarPlaceholder: {
    width: '40px',
    height: '40px',
    borderRadius: '20px',
    background: 'var(--primary-color)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: '1rem',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarInitials: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: '1.2rem',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  guestInfo: {
    flex: 1,
  },
  guestName: {
    fontWeight: 'bold',
    color: 'var(--text-primary)',
    fontSize: '0.95rem',
  },
  guestSub: {
    color: 'var(--text-secondary)',
    fontSize: '0.8rem',
  },
  guestStatus: {
    marginLeft: '1rem',
  },
  statusBadgeOk: {
    padding: '0.25rem 0.5rem',
    background: 'var(--success-bg)',
    color: 'var(--success-color)',
    borderRadius: '8px',
    fontSize: '0.7rem',
    fontWeight: 'bold',
  },
  statusBadgePending: {
    padding: '0.25rem 0.5rem',
    background: 'var(--warning-color)',
    color: '#fff',
    borderRadius: '8px',
    fontSize: '0.7rem',
    fontWeight: 'bold',
  },
  infoText: {
    textAlign: 'center',
    color: 'var(--text-secondary)',
    fontSize: '0.9rem',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    background: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    padding: '1rem',
  },
  modalContent: {
    background: 'var(--surface-color)',
    padding: '1.5rem',
    borderRadius: '20px',
    width: '100%',
    maxWidth: '350px',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  modalTitle: {
    margin: 0,
    textAlign: 'center',
    color: 'var(--primary-color)',
  },
  modalAvatarBox: {
    display: 'flex',
    justifyContent: 'center',
  },
  modalAvatarPlaceholder: {
    width: '100px',
    height: '100px',
    borderRadius: '50px',
    background: 'var(--primary-color)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '3rem',
    fontWeight: 'bold',
  },
  modalAvatarImg: {
    width: '100px',
    height: '100px',
    borderRadius: '50px',
    objectFit: 'cover',
    border: '4px solid var(--border-color)',
  },
  modalDetails: {
    color: 'var(--text-primary)',
    fontSize: '0.9rem',
    lineHeight: 1.5,
  },
  modalCheckInBtn: {
    padding: '0.75rem',
    background: 'var(--success-color)',
    color: '#fff',
    border: 'none',
    borderRadius: '12px',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '1rem',
  },
  modalCancelBtn: {
    padding: '0.75rem',
    background: 'var(--surface-elevated)',
    color: 'var(--text-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '1rem',
  }
};

export default GuestListPage;
