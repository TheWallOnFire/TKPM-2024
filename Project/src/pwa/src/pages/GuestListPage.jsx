import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAuthToken } from '../db/indexedDB';

function GuestListPage({ onlineStatus, selectedConcert }) {
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const loadGuests = useCallback(async () => {
    if (!selectedConcert || !onlineStatus) return;
    setLoading(true);
    setError('');
    try {
      const token = await getAuthToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/concerts/${selectedConcert.id}/guests?limit=500`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cannot load guest list');
      setGuests(data.guests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedConcert, onlineStatus]);

  useEffect(() => {
    loadGuests();
  }, [loadGuests]);

  const filteredGuests = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return guests;
    return guests.filter(guest =>
      `${guest.guestName || ''} ${guest.guestEmail || ''} ${guest.guestPhone || ''}`.toLowerCase().includes(value)
    );
  }, [guests, query]);

  const toggleGuest = async (guest) => {
    if (!onlineStatus) {
      setError('Guest checklist needs network connection to update all PWA devices.');
      return;
    }
    setBusyId(guest.id);
    setError('');
    try {
      const token = await getAuthToken();
      const checkedIn = guest.status !== 'CHECKED_IN';
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/checkin/guests/${guest.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ checkedIn })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cannot update guest');
      setGuests(prev => prev.map(item => item.id === guest.id ? { ...item, status: data.guest.status } : item));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={styles.page}>
      <section style={styles.card}>
        <div style={styles.headerRow}>
          <div>
            <h2 style={styles.title}>Guest checklist</h2>
            <p style={styles.subtitle}>{selectedConcert?.title}</p>
          </div>
          <button type="button" onClick={loadGuests} disabled={loading || !onlineStatus} style={styles.secondaryBtn}>Refresh</button>
        </div>

        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, email, phone..."
          style={styles.searchInput}
        />

        {error && <div style={styles.error}>{error}</div>}

        <div style={styles.summary}>
          <span>Total: {guests.length}</span>
          <span>Checked in: {guests.filter(guest => guest.status === 'CHECKED_IN').length}</span>
        </div>
      </section>

      <section style={styles.list}>
        {loading ? (
          <div style={styles.empty}>Loading guests...</div>
        ) : filteredGuests.length === 0 ? (
          <div style={styles.empty}>No guests found for this concert.</div>
        ) : filteredGuests.map(guest => {
          const checked = guest.status === 'CHECKED_IN';
          return (
            <div key={guest.id} style={styles.guestItem}>
              <div style={styles.avatar}>{(guest.guestName || '?').charAt(0).toUpperCase()}</div>
              <div style={styles.guestInfo}>
                <div style={styles.guestName}>{guest.guestName || 'Unnamed guest'}</div>
                <div style={styles.guestSub}>{guest.guestEmail || '-'} {guest.guestPhone ? `• ${guest.guestPhone}` : ''}</div>
                <div style={styles.guestSub}>{[guest.sponsorName, guest.zone].filter(Boolean).join(' / ') || 'No sponsor/zone'}</div>
              </div>
              <button
                type="button"
                disabled={busyId === guest.id}
                onClick={() => toggleGuest(guest)}
                style={{ ...styles.toggleBtn, ...(checked ? styles.toggleBtnOn : styles.toggleBtnOff) }}
              >
                {checked ? 'Undo' : 'Confirm'}
              </button>
            </div>
          );
        })}
      </section>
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
    borderRadius: '16px',
    padding: '1rem',
    border: '1px solid var(--border-color)',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
  },
  title: {
    margin: 0,
    fontSize: '1.15rem',
    color: 'var(--primary-color)',
  },
  subtitle: {
    margin: '0.25rem 0 0',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
  },
  searchInput: {
    width: '100%',
    marginTop: '1rem',
    padding: '0.8rem 1rem',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
    background: 'var(--surface-elevated)',
    color: 'var(--text-primary)',
    outline: 'none',
  },
  summary: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '0.75rem',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
  },
  secondaryBtn: {
    padding: '0.55rem 0.8rem',
    borderRadius: '10px',
    border: '1px solid var(--border-color)',
    background: 'var(--surface-elevated)',
    color: 'var(--text-primary)',
    fontWeight: 700,
  },
  error: {
    marginTop: '0.75rem',
    color: 'var(--error-color)',
    fontSize: '0.85rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  empty: {
    padding: '2rem 1rem',
    textAlign: 'center',
    color: 'var(--text-secondary)',
  },
  guestItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.9rem',
    borderRadius: '14px',
    border: '1px solid var(--border-color)',
    background: 'var(--surface-color)',
  },
  avatar: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    background: 'var(--surface-elevated)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    color: 'var(--primary-color)',
    flexShrink: 0,
  },
  guestInfo: {
    flex: 1,
    minWidth: 0,
  },
  guestName: {
    fontWeight: 800,
    color: 'var(--text-primary)',
  },
  guestSub: {
    marginTop: '0.15rem',
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  toggleBtn: {
    minWidth: '82px',
    padding: '0.55rem 0.7rem',
    borderRadius: '10px',
    border: 'none',
    fontWeight: 800,
  },
  toggleBtnOn: {
    background: 'rgba(34, 197, 94, 0.16)',
    color: 'var(--success-color)',
  },
  toggleBtnOff: {
    background: 'var(--primary-color)',
    color: '#fff',
  },
};

export default GuestListPage;
