import { useState, useEffect, useCallback, useRef } from 'react';
import socketService from '../services/socketService';

export function useSocket(concertId) {
  const [ticketUpdates, setTicketUpdates] = useState({});
  const [isConnected, setIsConnected] = useState(false);
  const connectedRef = useRef(false);

  useEffect(() => {
    if (!connectedRef.current) {
      socketService.connect();
      connectedRef.current = true;
      setIsConnected(true);
    }

    const handleUpdate = (data) => {
      setTicketUpdates(prev => ({
        ...prev,
        [`${data.concertId}-${data.ticketType}`]: {
          decrement: data.decrement,
          timestamp: data.timestamp,
        },
      }));
    };

    socketService.on('ticket:update', handleUpdate);

    if (concertId) {
      socketService.joinConcert(concertId);
    }

    return () => {
      socketService.off('ticket:update', handleUpdate);
      if (concertId) {
        socketService.leaveConcert(concertId);
      }
    };
  }, [concertId]);

  const getDecrement = useCallback((cId, ticketType) => {
    const key = `${cId}-${ticketType}`;
    return ticketUpdates[key]?.decrement || 0;
  }, [ticketUpdates]);

  return { ticketUpdates, isConnected, getDecrement };
}

export default useSocket;
