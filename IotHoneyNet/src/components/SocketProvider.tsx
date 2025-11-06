/**
 * WebSocket Provider using socket.io-client
 * Manages real-time connection to backend and exposes attack stream
 * Uses singleton pattern to prevent duplicate connections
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

// Singleton socket instance
let socket: Socket | null = null;

/**
 * Get or create singleton socket instance
 */
export function getSocket(): Socket | null {
  if (isMockMode()) {
    return null;
  }

  if (socket && socket.connected) {
    return socket;
  }

  // Create only once
  const wsUrl = getWsBase();
  console.log('Creating socket connection to:', wsUrl);
  
  socket = io(wsUrl, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
    autoConnect: true,
  });

  socket.on('connect_error', (err) => {
    console.warn('Socket connect_error', err);
  });

  socket.on('connect', () => {
    console.info('Socket connected', socket?.id);
  });

  socket.on('disconnect', (reason) => {
    console.warn('Socket disconnected', reason);
  });

  // Cleanup on page unload
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
      if (socket) {
        socket.close();
        socket = null;
      }
    });
  }

  return socket;
}

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socketState, setSocketState] = useState<Socket | null>(null);
  const [status, setStatus] = useState<SocketStatus>({ connected: false });
  const [latestAttack, setLatestAttack] = useState<AttackObject | null>(null);

  useEffect(() => {
    if (isMockMode()) {
      console.log('Mock mode enabled - socket disabled');
      return;
    }

    const s = getSocket();
    if (!s) {
      return;
    }

    setSocketState(s);

    const handleConnect = () => {
      console.log('WebSocket connected');
      setStatus({ connected: true, message: 'Connected' });
    };

    const handleDisconnect = () => {
      console.log('WebSocket disconnected');
      setStatus({ connected: false, message: 'Disconnected' });
    };

    const handleStatus = (data: { message: string; server_time: string }) => {
      console.log('Status update:', data);
      setStatus({ connected: true, message: data.message, server_time: data.server_time });
    };

    const handleNewAttack = (attack: AttackObject) => {
      console.log('New attack received:', attack);
      setLatestAttack(attack);
    };

    const handleLatestAttacks = (attacks: AttackObject[]) => {
      console.log('Latest attacks received:', attacks.length);
      if (attacks.length > 0) {
        setLatestAttack(attacks[0]);
      }
    };

    const handleConnectError = (error: Error) => {
      console.error('WebSocket connection error:', error);
      setStatus({ connected: false, message: 'Connection error' });
    };

    s.on('connect', handleConnect);
    s.on('disconnect', handleDisconnect);
    s.on('status', handleStatus);
    s.on('new_attack', handleNewAttack);
    s.on('latest_attacks', handleLatestAttacks);
    s.on('connect_error', handleConnectError);

    // If already connected, set status immediately
    if (s.connected) {
      setStatus({ connected: true, message: 'Connected' });
    }

    return () => {
      s.off('connect', handleConnect);
      s.off('disconnect', handleDisconnect);
      s.off('status', handleStatus);
      s.off('new_attack', handleNewAttack);
      s.off('latest_attacks', handleLatestAttacks);
      s.off('connect_error', handleConnectError);
      // Don't close socket here - it's a singleton, might be used elsewhere
    };
  }, []);

  const requestLatest = useCallback(() => {
    if (socketState?.connected) {
      socketState.emit('request_latest_attacks');
    }
  }, [socketState]);

  return (
    <SocketContext.Provider value={{ socket: socketState, status, latestAttack, requestLatest }}>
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
