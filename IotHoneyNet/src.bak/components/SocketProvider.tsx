/**
 * WebSocket Provider using socket.io-client
 * Manages real-time connection to backend and exposes attack stream
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { getWsBase, isMockMode } from '@/lib/config';
import type { AttackObject, SocketStatus } from '@/lib/types';

interface SocketContextValue {
  socket: Socket | null;
  status: SocketStatus;
  latestAttack: AttackObject | null;
  requestLatest: () => void;
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [status, setStatus] = useState<SocketStatus>({ connected: false });
  const [latestAttack, setLatestAttack] = useState<AttackObject | null>(null);

  useEffect(() => {
    if (isMockMode()) {
      console.log('Mock mode enabled - socket disabled');
      return;
    }

    const wsUrl = getWsBase();
    console.log('Connecting to WebSocket:', wsUrl);

    const newSocket = io(wsUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    newSocket.on('connect', () => {
      console.log('WebSocket connected');
      setStatus({ connected: true, message: 'Connected' });
    });

    newSocket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setStatus({ connected: false, message: 'Disconnected' });
    });

    newSocket.on('status', (data: { message: string; server_time: string }) => {
      console.log('Status update:', data);
      setStatus({ connected: true, message: data.message, server_time: data.server_time });
    });

    newSocket.on('new_attack', (attack: AttackObject) => {
      console.log('New attack received:', attack);
      setLatestAttack(attack);
    });

    newSocket.on('latest_attacks', (attacks: AttackObject[]) => {
      console.log('Latest attacks received:', attacks.length);
      if (attacks.length > 0) {
        setLatestAttack(attacks[0]);
      }
    });

    newSocket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      setStatus({ connected: false, message: 'Connection error' });
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const requestLatest = useCallback(() => {
    if (socket?.connected) {
      socket.emit('request_latest_attacks');
    }
  }, [socket]);

  return (
    <SocketContext.Provider value={{ socket, status, latestAttack, requestLatest }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};
