import { useState, useEffect } from 'react';
import { getAuthToken } from '../db/indexedDB';

function ConcertListPage({ onSelectConcert }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const token = await getAuthToken();
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/checkin/events`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lỗi khi tải danh sách sự kiện');

        const now = new Date();
        const upcomingEvents = (data.events || [])
          .filter((event) => new Date(event.eventDate) >= now)
          .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

        setEvents(upcomingEvents);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
  }, []);

  if (loading) {
    return <div style={styles.center}>Đang tải danh sách sự kiện...</div>;
  }

  if (error) {
    return <div style={styles.centerError}>{error}</div>;
  }

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Chọn Sự Kiện Để Soát Vé</h2>
      {events.length === 0 ? (
        <p style={styles.empty}>Bạn chưa được phân quyền soát vé cho sự kiện nào.</p>
      ) : (
        <div style={styles.list}>
          {events.map((event) => (
            <div key={event.id} style={styles.card} onClick={() => onSelectConcert(event)}>
              <h3 style={styles.cardTitle}>{event.title}</h3>
              <p style={styles.cardInfo}>📍 {event.venue || 'Chưa có địa điểm'}</p>
              <p style={styles.cardInfo}>🕒 {new Date(event.eventDate).toLocaleDateString('vi-VN')}</p>
              
              <div style={styles.stats}>
                <div style={styles.statBox}>
                  <span style={styles.statLabel}>Tổng vé</span>
                  <span style={styles.statValue}>{event.totalTickets}</span>
                </div>
                <div style={styles.statBox}>
                  <span style={styles.statLabel}>Khách mời</span>
                  <span style={styles.statValue}>{event.totalGuests}</span>
                </div>
                <div style={styles.statBox}>
                  <span style={styles.statLabel}>Đã check-in</span>
                  <span style={{...styles.statValue, color: 'var(--success-color)'}}>
                    {event.checkedInTotal}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    padding: '1.5rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    animation: 'fadeIn 0.3s ease-out',
    maxWidth: '500px',
    margin: '0 auto',
  },
  title: {
    fontSize: '1.25rem',
    color: 'var(--primary-color)',
    margin: '0 0 1rem 0',
  },
  center: {
    padding: '3rem 1rem',
    textAlign: 'center',
    color: 'var(--text-secondary)',
  },
  centerError: {
    padding: '3rem 1rem',
    textAlign: 'center',
    color: 'var(--error-color)',
    fontWeight: 'bold',
  },
  empty: {
    textAlign: 'center',
    color: 'var(--text-secondary)',
    marginTop: '2rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  card: {
    background: 'var(--surface-color)',
    borderRadius: '16px',
    padding: '1.25rem',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    border: '1px solid var(--border-color)',
    cursor: 'pointer',
    transition: 'transform 0.2s',
  },
  cardTitle: {
    margin: '0 0 0.5rem 0',
    fontSize: '1.1rem',
    color: 'var(--text-primary)',
  },
  cardInfo: {
    margin: '0 0 0.25rem 0',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
  },
  stats: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '1rem',
    paddingTop: '1rem',
    borderTop: '1px dashed var(--border-color)',
  },
  statBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
    marginBottom: '0.25rem',
  },
  statValue: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: 'var(--text-primary)',
  }
};

export default ConcertListPage;
