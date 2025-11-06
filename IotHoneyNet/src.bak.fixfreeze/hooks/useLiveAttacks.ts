/**
 * Robust useLiveAttacks hook for real-time attack monitoring
 * 
 * Features:
 * - Connects to Socket.IO with WebSocket transport
 * - Immediately forwards new_attack events (fast path)
 * - Batches KPI updates using throttle (default 400ms)
 * - Periodically reconciles with server /api/stats (default 30s)
 * - Supports polling fallback if socket fails
 * - Exposes flushPending() for manual KPI update
 */

import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Attack } from '@/lib/types';

export interface UseLiveAttacksOptions {
  /** WebSocket URL - defaults to VITE_WS_BASE or http://localhost:5000 */
  wsUrl?: string;
  /** API base URL - defaults to VITE_API_BASE or http://localhost:5000 */
  apiBase?: string;
  /** Throttle interval for KPI updates in milliseconds (default: 400ms) */
  throttleMs?: number;
  /** Reconciliation interval with server in milliseconds (default: 30000ms / 30s) */
  reconcileIntervalMs?: number;
  /** Callback fired immediately when a new attack is received */
  onAttack?: (attack: Attack) => void;
  /** Callback for KPI updates - receives increment or snapshot */
  onStats?: (payload: { increment?: number; snapshot?: any }) => void;
  /** Enable mock mode (skip socket connection) */
  mockMode?: boolean;
}

export interface UseLiveAttacksReturn {
  /** Manually flush pending KPI updates */
  flushPending: () => void;
  /** Connection status */
  connected: boolean;
}

/**
 * Custom hook for live attack monitoring with throttled KPI updates
 * 
 * Why batching KPI updates:
 * - Performance: Avoids long blocking renders when many attacks arrive simultaneously
 * - Smooth UX: Updates appear smoothly without janky animations
 * - Reduced overhead: Fewer state updates = fewer re-renders
 * 
 * Why reconciliation:
 * - Prevents drift: Server stats are authoritative
 * - Handles missed events: Catches attacks that might not have come through socket
 * - Network resilience: Works even if socket temporarily disconnects
 */
export const useLiveAttacks = (
  options: UseLiveAttacksOptions = {}
): UseLiveAttacksReturn => {
  const {
    wsUrl = import.meta.env.VITE_WS_BASE || 'http://localhost:5000',
    apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:5000',
    throttleMs = 400,
    reconcileIntervalMs = 30000,
    onAttack,
    onStats,
    mockMode = false,
  } = options;

  // Refs to persist across renders without causing re-renders
  const socketRef = useRef<Socket | null>(null);
  const pendingCountRef = useRef<number>(0);
  const flushTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconcileTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pollFallbackTimerRef = useRef<NodeJS.Timeout | null>(null);
  const connectedRef = useRef<boolean>(false);
  const fallbackActiveRef = useRef<boolean>(false);
  const failedConnectsRef = useRef<number>(0);

  /**
   * Flush pending KPI updates
   * Called manually or by throttle timer
   */
  const flushPending = useCallback(() => {
    if (pendingCountRef.current > 0 && onStats) {
      const count = pendingCountRef.current;
      pendingCountRef.current = 0;
      onStats({ increment: count });
    }
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, [onStats]);

  /**
   * Schedule a flush after throttleMs
   * Uses a single timer - if multiple attacks arrive, we reset the timer
   */
  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
    }
    flushTimerRef.current = setTimeout(() => {
      flushPending();
    }, throttleMs);
  }, [throttleMs, flushPending]);

  /**
   * Handle new attack - immediate fast path
   */
  const handleNewAttack = useCallback(
    (attack: Attack) => {
      // Fast path: immediately notify chart/UI
      if (onAttack) {
        try {
          onAttack(attack);
        } catch (error) {
          console.error('Error in onAttack callback:', error);
        }
      }

      // Batch KPI updates
      pendingCountRef.current += 1;
      scheduleFlush();
    },
    [onAttack, scheduleFlush]
  );

  /**
   * Reconciliation with server stats
   * Fetches authoritative stats from server periodically
   */
  const reconcileStats = useCallback(async () => {
    try {
      const response = await fetch(`${apiBase}/api/stats`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.success && onStats) {
        onStats({ snapshot: data.data });
      }
    } catch (error) {
      console.warn('Reconciliation failed:', error);
      // Don't throw - this is a background operation
    }
  }, [apiBase, onStats]);

  /**
   * Polling fallback when socket fails
   * Checks for new attacks via REST API
   */
  const pollFallback = useCallback(async () => {
    if (connectedRef.current) {
      // Socket is working, skip polling
      return;
    }

    try {
      const response = await fetch(`${apiBase}/api/attacks?limit=1`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.success && data.data.length > 0 && onAttack) {
        // Treat as new attack (simple fallback - could be improved with timestamp tracking)
        handleNewAttack(data.data[0] as Attack);
      }
    } catch (error) {
      console.warn('Polling fallback failed:', error);
    }
  }, [apiBase, onAttack, handleNewAttack]);

  // Initialize socket connection
  useEffect(() => {
    if (mockMode) {
      console.log('useLiveAttacks: Mock mode enabled, skipping socket connection');
      return;
    }

    console.log('useLiveAttacks: Connecting to', wsUrl);
    const socket = io(wsUrl, {
      transports: ['websocket', 'polling'], // Allow polling fallback
      timeout: 20000, // 20s connect timeout
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    // Connection handlers
    socket.on('connect', () => {
      console.log('useLiveAttacks: Socket connected', socket.id);
      connectedRef.current = true;
      fallbackActiveRef.current = false;
      failedConnectsRef.current = 0; // Reset on successful connect
      
      // Request latest attacks on connect
      socket.emit('request_latest_attacks');
    });

    socket.on('disconnect', (reason) => {
      console.warn('useLiveAttacks: Socket disconnected', reason);
      connectedRef.current = false;
    });

    socket.on('connect_error', (error) => {
      console.warn('useLiveAttacks: Socket connect_error', error);
      connectedRef.current = false;
      failedConnectsRef.current += 1;
      
      // Activate polling fallback after 3 failed attempts
      if (failedConnectsRef.current >= 3 && !fallbackActiveRef.current) {
        console.log('useLiveAttacks: Multiple connection failures, activating polling fallback');
        fallbackActiveRef.current = true;
      }
    });

    // Event handlers
    socket.on('status', (data: { message: string; server_time: string }) => {
      console.log('useLiveAttacks: Status:', data.message);
    });

    socket.on('new_attack', (attack: Attack) => {
      console.log('useLiveAttacks: New attack received:', attack.id);
      handleNewAttack(attack);
    });

    socket.on('latest_attacks', (attacks: Attack[]) => {
      console.log(`useLiveAttacks: Latest attacks received: ${attacks.length}`);
      if (attacks.length > 0 && onAttack) {
        // Process historical attacks - don't increment counts, just show them
        attacks.forEach((attack) => {
          try {
            onAttack(attack);
          } catch (error) {
            console.error('Error processing historical attack:', error);
          }
        });
        
        // Update stats from server
        if (onStats) {
          // We could calculate increment from attacks.length, but safer to reconcile
          reconcileStats();
        }
      }
    });

    socket.on('arduino_msg', (data: { msg: string }) => {
      console.log('useLiveAttacks: Arduino message:', data.msg);
    });

    // Initial reconciliation
    reconcileStats();

    // Set up reconciliation timer
    reconcileTimerRef.current = setInterval(() => {
      reconcileStats();
    }, reconcileIntervalMs);

    // Set up polling fallback (runs more frequently than reconciliation)
    pollFallbackTimerRef.current = setInterval(() => {
      pollFallback();
    }, reconcileIntervalMs / 2); // Poll at half the reconciliation interval

    // Cleanup
    return () => {
      console.log('useLiveAttacks: Cleaning up');
      
      // Clear timers
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
      }
      if (reconcileTimerRef.current) {
        clearInterval(reconcileTimerRef.current);
      }
      if (pollFallbackTimerRef.current) {
        clearInterval(pollFallbackTimerRef.current);
      }

      // Disconnect socket
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      // Flush any pending updates
      flushPending();
    };
  }, [wsUrl, mockMode, handleNewAttack, reconcileStats, pollFallback, reconcileIntervalMs, flushPending]);

  return {
    flushPending,
    connected: connectedRef.current,
  };
};
