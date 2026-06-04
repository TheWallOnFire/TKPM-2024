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
        [`${data.concertId}-${data.ticketTypeId}`]: {
          remainingQuantity: data.remainingQuantity,
          timestamp: data.timestamp,
        },
      }));
    };

    socketService.on('ticketUpdate', handleUpdate);

    if (concertId) {
      socketService.joinConcert(concertId);
    }

    return () => {
      socketService.off('ticketUpdate', handleUpdate);
      if (concertId) {
        socketService.leaveConcert(concertId);
      }
    };
  }, [concertId]);

  const getRemainingQuantity = useCallback((cId, ticketTypeId) => {
    const key = `${cId}-${ticketTypeId}`;
    return ticketUpdates[key]?.remainingQuantity;
  }, [ticketUpdates]);

  return { ticketUpdates, isConnected, getRemainingQuantity };
}

export default useSocket;
