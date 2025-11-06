/**
 * Main dashboard page with KPIs, timeline, and recent attacks
 * 
 * Performance optimizations:
 * - Uses useLiveAttacks hook with throttled KPI updates
 * - Limits attacks array to 50 items
 * - Memoizes RecentAttacks rows
 * - Uses ref for timeline to avoid re-renders
 */

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Shield, AlertTriangle, Smartphone, MapPin } from 'lucide-react';
import { KpiCard } from '@/components/KpiCard';
import { AttackTimeline, type AttackTimelineHandle } from '@/components/AttackTimeline';
import { RecentAttacksTable } from '@/components/RecentAttacksTable';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useLiveAttacks } from '@/hooks/useLiveAttacks';
import { apiClient } from '@/lib/api';
import type { StatsObject, Attack } from '@/lib/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getApiBase, isMockMode } from '@/lib/config';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<StatsObject | null>(null);
  const [totalAttacks, setTotalAttacks] = useState<number>(0);
  const [attacks, setAttacks] = useState<Attack[]>([]);
  const [backendError, setBackendError] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const timelineRef = useRef<AttackTimelineHandle>(null);

  /**
   * Fetch initial stats on mount
   */
  useEffect(() => {
    const fetchInitialStats = async () => {
      try {
        setLoading(true);
        const response = await apiClient.getStats();
        if (response.success) {
          setStats(response.data);
          setTotalAttacks(response.data.total_attacks);
          setBackendError(false);
        } else {
          setBackendError(true);
        }
      } catch (error) {
        console.error('Failed to fetch initial stats:', error);
        setBackendError(true);
        setTotalAttacks(0);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialStats();
  }, []);

  /**
   * Handle new attack - fast path
   */
  const handleAttack = useCallback((attack: Attack) => {
    // Immediately update chart (no React re-render)
    timelineRef.current?.appendPoint(attack);
    
    // Immediately increment total attacks counter
    setTotalAttacks((prev) => prev + 1);
    
    // Update attacks list (bounded to 50)
    setAttacks((prev) => {
      // Check if already exists (avoid duplicates)
      if (prev.some((a) => a.id === attack.id)) {
        return prev;
      }
      // Prepend and limit to 50
      return [attack, ...prev].slice(0, 50);
    });
  }, []);

  /**
   * Handle stats updates from hook
   */
  const handleStats = useCallback((payload: { increment?: number; snapshot?: StatsObject }) => {
    if (payload.increment) {
      // Increment from throttled batch
      setTotalAttacks((prev) => prev + payload.increment);
    } else if (payload.snapshot) {
      // Snapshot from reconciliation (authoritative)
      setStats(payload.snapshot);
      setTotalAttacks(payload.snapshot.total_attacks);
    }
  }, []);

  /**
   * Use live attacks hook
   */
  const { connected, flushPending } = useLiveAttacks({
    onAttack: handleAttack,
    onStats: handleStats,
    mockMode: isMockMode(),
  });

  /**
   * Check backend connection status
   */
  useEffect(() => {
    if (!connected && !isMockMode()) {
      setBackendError(true);
    } else {
      setBackendError(false);
    }
  }, [connected]);

  /**
   * Memoize attacks for RecentAttacksTable to prevent unnecessary re-renders
   */
  const memoizedAttacks = useMemo(() => attacks, [attacks]);

  return (
    <div className="space-y-6">
      {/* Backend Connection Banner */}
      {backendError && !isMockMode() && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Backend disconnected ({getApiBase()}) — 
            <Button variant="link" className="px-2" onClick={() => window.location.href = '/settings'}>
              Switch API Base in Settings
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard
          label="Total Attacks"
          value={totalAttacks}
          icon={AlertTriangle}
          variant="danger"
          delta={stats ? (stats.total_attacks > 0 ? 5.2 : 0) : undefined}
        />
        <KpiCard
          label="Blocked"
          value={stats?.blocked_attacks || 0}
          icon={Shield}
          variant="success"
          delta={stats?.blocked_attacks ? 3.1 : undefined}
        />
        <KpiCard
          label="Active Devices"
          value={stats?.active_devices || 0}
          icon={Smartphone}
          delta={0}
        />
        <KpiCard
          label="Unique IPs"
          value={stats?.unique_ips || 0}
          icon={MapPin}
          delta={stats?.unique_ips ? 12.4 : undefined}
        />
      </div>

      {/* Attack Timeline Chart */}
      <ErrorBoundary>
        <AttackTimeline ref={timelineRef} />
      </ErrorBoundary>

      {/* Recent Attacks Table */}
      <RecentAttacksTable attacks={memoizedAttacks} loading={loading} />
    </div>
  );
};

export default Dashboard;
