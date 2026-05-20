import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';

const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000');

function App() {
  const [concerts, setConcerts] = useState([
    { id: 'c1', title: 'Anh Trai Say Hi - Concert 2024', status: 'PUBLISHED', ticketsLeft: 2700 },
    { id: 'c2', title: 'Chị Đẹp Đạp Gió Rẽ Sóng 2024', status: 'PUBLISHED', ticketsLeft: 1200 }
  ]);

  useEffect(() => {
    console.log('Connecting to real-time ticket socket...');
    socket.on('ticketUpdate', (data) => {
      // Structure expected: { concertId, ticketTypeId, remaining_quantity }
      console.log('Received real-time ticket update:', data);
      setConcerts(prev => prev.map(c => {
        if (c.id === data.concertId) {
          return { ...c, ticketsLeft: data.remaining_quantity };
        }
        return c;
      }));
    });

    return () => {
      socket.off('ticketUpdate');
    };
  }, []);

  return (
    <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
      <header style={{ borderBottom: '1px solid #444', paddingBottom: '1rem', marginBottom: '2rem' }}>
        <h1>🎫 TicketBox</h1>
        <p>Hệ thống bán vé concert âm nhạc có khả năng chịu tải cực cao</p>
      </header>

      <section>
        <h2>Danh Sách Concert Đang Mở Bán</h2>
        <div style={{ display: 'grid', gap: '1.5rem', marginTop: '1.5rem' }}>
          {concerts.map(concert => (
            <div key={concert.id} style={{
              border: '1px solid #444',
              borderRadius: '8px',
              padding: '1.5rem',
              background: '#2a2a2a',
              color: '#fff'
            }}>
              <h3>{concert.title}</h3>
              <p>Trạng thái: <span style={{ color: '#4caf50' }}>{concert.status}</span></p>
              <p>Số vé còn lại: <strong>{concert.ticketsLeft}</strong> (Cập nhật thời gian thực)</p>
              <button style={{
                background: '#646cff',
                color: '#fff',
                border: 'none',
                marginTop: '0.5rem'
              }} onClick={() => alert(`Đặt vé cho: ${concert.title}`)}>Mua Vé Ngay</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default App;
