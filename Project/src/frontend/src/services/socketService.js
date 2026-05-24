import { io } from 'socket.io-client';
import { SOCKET_URL, USE_MOCK } from '../utils/constants';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
    this.mockIntervals = [];
  }

  connect() {
    if (USE_MOCK) {
      console.log('[Socket Mock] Connected');
      this.startMockUpdates();
      return;
    }

    this.socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    this.socket.on('ticket:update', (data) => {
      this.emit('ticket:update', data);
    });

    this.socket.on('concert:update', (data) => {
      this.emit('concert:update', data);
    });
  }

  startMockUpdates() {
    // Simulate real-time ticket decrements every 3-8 seconds
    const interval = setInterval(() => {
      const concertIds = ['concert-001', 'concert-002', 'concert-004'];
      const randomConcertId = concertIds[Math.floor(Math.random() * concertIds.length)];
      const ticketTypes = ['SVIP', 'VIP', 'CAT1', 'CAT2', 'GA'];
      const randomType = ticketTypes[Math.floor(Math.random() * ticketTypes.length)];
      const decrement = Math.floor(Math.random() * 3) + 1;

      this.emit('ticket:update', {
        concertId: randomConcertId,
        ticketType: randomType,
        decrement,
        timestamp: Date.now(),
      });
    }, Math.random() * 5000 + 3000);

    this.mockIntervals.push(interval);
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);

    if (this.socket && !USE_MOCK) {
      this.socket.on(event, callback);
    }
  }

  off(event, callback) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) callbacks.splice(index, 1);
    }

    if (this.socket && !USE_MOCK) {
      this.socket.off(event, callback);
    }
  }

  emit(event, data) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(cb => cb(data));
    }
  }

  joinConcert(concertId) {
    if (this.socket && !USE_MOCK) {
      this.socket.emit('join:concert', concertId);
    }
  }

  leaveConcert(concertId) {
    if (this.socket && !USE_MOCK) {
      this.socket.emit('leave:concert', concertId);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.mockIntervals.forEach(id => clearInterval(id));
    this.mockIntervals = [];
    this.listeners.clear();
  }

  isConnected() {
    if (USE_MOCK) return true;
    return this.socket?.connected || false;
  }
}

const socketService = new SocketService();
export default socketService;
