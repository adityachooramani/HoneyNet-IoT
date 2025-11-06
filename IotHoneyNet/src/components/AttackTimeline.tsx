/**
 * Real-time attack timeline chart using Chart.js with forwardRef
 * 
 * Performance optimizations:
 * - Uses forwardRef to expose appendPoint() directly
 * - Manipulates Chart.js instance directly (bypasses React render)
 * - Limits data points to 30 buckets for smooth performance
 * - Uses Chart.js update({preservation: true}) for efficient updates
 */

import React, { forwardRef, useImperativeHandle, useRef, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions,
  Chart,
  ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { Attack } from '@/lib/types';
import { format, startOfHour, subHours } from 'date-fns';

// ---------- Safe color helpers ----------
/**
 * normalizeAccentColor(token)
 * - Accepts CSS tokens like:
 *    "#3fa9f5", "rgb(63,169,245)", "hsl(203 92% 61%)", OR raw parts "203 92% 61%"
 * - Returns a color string that Canvas/Chart will accept (hsl(...) or hex or rgb(...)).
 */
function normalizeAccentColor(token: string | null): string {
  if (!token) return '#3fa9f5';
  const v = token.trim();

  // If already a full color string, return it
  if (v.startsWith('#') || v.startsWith('rgb') || v.startsWith('hsl') || v.indexOf('(') !== -1) {
    return v;
  }

  // If token looks like "203 92% 61%" (space-separated H S L), wrap into hsl()
  const parts = v.split(/\s+/).filter(Boolean);
  if (parts.length >= 3) {
    let [h, s, l] = parts;
    // Ensure sat and light have % suffix
    if (!/%$/.test(s)) s = s + (/\d+$/.test(s) ? '%' : '');
    if (!/%$/.test(l)) l = l + (/\d+$/.test(l) ? '%' : '');
    return `hsl(${h} ${s} ${l})`;
  }

  // Last fallback
  return '#3fa9f5';
}

/**
 * colorWithAlpha(base, alpha)
 * - If base is hsl(...) returns "hsl(... / alpha)"
 * - If base is rgb(...) returns rgba(...)
 * - If base is hex, converts to rgba using a tiny canvas.
 */
function colorWithAlpha(base: string, alpha = 0.12): string {
  try {
    const s = base.trim();
    if (s.startsWith('hsl')) {
      // add or replace alpha
      if (s.includes('/')) {
        return s.replace(/\/\s*[\d.]+%?\)/, `/ ${alpha})`);
      }
      return s.replace(/\)$/, ` / ${alpha})`);
    }
    if (s.startsWith('rgb(')) {
      return s.replace(/^rgb\(/, 'rgba(').replace(/\)$/, `, ${alpha})`);
    }
    // convert hex to rgba via canvas
    const cvs = document.createElement('canvas');
    cvs.width = cvs.height = 1;
    const ctx = cvs.getContext('2d');
    if (!ctx) return `rgba(63,169,245, ${alpha})`;
    ctx.fillStyle = s.startsWith('#') ? s : '#3fa9f5';
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${alpha})`;
  } catch (e) {
    return `rgba(63,169,245, ${alpha})`;
  }
}

/**
 * createSafeGradient(ctx, chartArea, accentToken)
 * - Creates a linear gradient safely; always returns a valid CanvasFillStyle
 * - If gradient cannot be created, returns a solid color string with alpha.
 */
function createSafeGradient(
  ctx: CanvasRenderingContext2D,
  chartArea: { top: number; bottom: number; left: number; right: number },
  accentToken: string | null
): CanvasGradient | string {
  const accent = normalizeAccentColor(accentToken);
  const startColor = accent;
  const endColor = colorWithAlpha(accent, 0.0);

  try {
    const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    // Defensive: ensure colors are strings acceptable by canvas
    grad.addColorStop(0, startColor);
    grad.addColorStop(1, endColor);
    return grad;
  } catch (err) {
    console.warn('createSafeGradient failed, falling back to solid color:', err);
    return colorWithAlpha(accent, 0.12); // return solid color string
  }
}
// ---------- End safe color helpers ----------

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface AttackTimelineProps {
  /** Initial data points to preload (optional) */
  initialData?: Array<{ timestamp: string; count: number }>;
}

export interface AttackTimelineHandle {
  /** Append a new attack point to the chart (fast, no React re-render) */
  appendPoint: (attack: Attack) => void;
  /** Initialize chart with historical data points */
  initialize: (points: Array<{ timestamp: string; count: number }>) => void;
  /** Reset chart to empty state */
  reset: () => void;
}

/**
 * AttackTimeline component with forwardRef for direct chart manipulation
 * 
 * Why forwardRef:
 * - Allows parent to call appendPoint() without triggering React re-render
 * - Direct Chart.js manipulation is faster than React state updates
 * - Enables real-time updates without performance degradation
 */
export const AttackTimeline = forwardRef<AttackTimelineHandle, AttackTimelineProps>(
  ({ initialData }, ref) => {
    // react-chartjs-2 Line component ref - in v5+ it directly gives us the Chart instance
    const chartRef = useRef<Chart<'line'> | null>(null);
    const bucketsRef = useRef<Map<string, number>>(new Map());
    const maxBuckets = 30; // Keep last 30 time buckets

    /**
     * Get or create time bucket key from timestamp
     * Buckets by hour for consistent display
     */
    const getBucketKey = (timestamp: string): string => {
      const date = new Date(timestamp);
      const hourStart = startOfHour(date);
      return hourStart.toISOString();
    };

    /**
     * Initialize buckets with last 30 hours
     */
    const initializeBuckets = () => {
      const now = new Date();
      const buckets = new Map<string, number>();
      
      for (let i = maxBuckets - 1; i >= 0; i--) {
        const hour = startOfHour(subHours(now, i));
        buckets.set(hour.toISOString(), 0);
      }
      
      bucketsRef.current = buckets;
    };

    /**
     * Get chart data from current buckets
     */
    const getChartData = (): ChartData<'line'> => {
      const buckets = Array.from(bucketsRef.current.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-maxBuckets); // Keep only last 30

      const labels = buckets.map(([timestamp]) => {
        return format(new Date(timestamp), 'HH:mm');
      });

      const data = buckets.map(([, count]) => count);

      // Get CSS variable for accent color or fallback
      const accentToken = getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim() || null;
      const accentColor = normalizeAccentColor(accentToken);

      return {
        labels,
        datasets: [
          {
            label: 'Attacks',
            data,
            borderColor: accentColor,
            backgroundColor: (context) => {
              const chart = context.chart;
              const ctx = chart.ctx;
              const chartArea = chart.chartArea || { top: 0, bottom: 300, left: 0, right: 0 };
              return createSafeGradient(ctx, chartArea, accentToken);
            },
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 6,
            borderWidth: 2,
          },
        ],
      };
    };

    /**
     * Initialize chart with historical data
     */
    const initialize = (points: Array<{ timestamp: string; count: number }>) => {
      initializeBuckets();
      
      points.forEach(({ timestamp, count }) => {
        const key = getBucketKey(timestamp);
        if (bucketsRef.current.has(key)) {
          bucketsRef.current.set(key, (bucketsRef.current.get(key) || 0) + count);
        }
      });

      if (chartRef.current) {
        chartRef.current.data = getChartData();
        chartRef.current.update('none'); // No animation on init
      }
    };

    /**
     * Append a new attack point (fast path - no React re-render)
     */
    const appendPoint = (attack: Attack) => {
      // Ignore latitude/longitude for timeline (used elsewhere)
      const key = getBucketKey(attack.timestamp);
      
      // If bucket doesn't exist, it's too old - ignore
      if (!bucketsRef.current.has(key)) {
        // Check if it's a new hour beyond our window
        const now = new Date();
        const attackTime = new Date(attack.timestamp);
        const hoursDiff = (now.getTime() - attackTime.getTime()) / (1000 * 60 * 60);
        
        if (hoursDiff > maxBuckets) {
          // Too old, ignore
          return;
        }
        
        // It's a future hour or edge case - add it
        bucketsRef.current.set(key, 1);
      } else {
        // Increment existing bucket
        bucketsRef.current.set(key, (bucketsRef.current.get(key) || 0) + 1);
      }

      // Ensure we don't exceed maxBuckets
      if (bucketsRef.current.size > maxBuckets) {
        const entries = Array.from(bucketsRef.current.entries())
          .sort((a, b) => a[0].localeCompare(b[0]));
        const toRemove = entries.slice(0, entries.length - maxBuckets);
        toRemove.forEach(([key]) => bucketsRef.current.delete(key));
      }

      // Update chart directly (bypasses React)
      if (chartRef.current) {
        chartRef.current.data = getChartData();
        // Use 'none' mode for fastest update, or 'default' for smooth animation
        chartRef.current.update({
          preservation: true, // Preserves animations and interactions
          duration: 200, // Smooth animation
        });
      }
    };

    /**
     * Reset chart to empty state
     */
    const reset = () => {
      initializeBuckets();
      if (chartRef.current) {
        chartRef.current.data = getChartData();
        chartRef.current.update('none');
      }
    };

    // Expose methods via ref
    useImperativeHandle(ref, () => ({
      appendPoint,
      initialize,
      reset,
    }), []); // Empty deps - methods use refs

    // Initialize buckets on mount
    useEffect(() => {
      initializeBuckets();
      
      // Initialize with provided data if available
      if (initialData) {
        initialize(initialData);
      }
    }, [initialData]);

    const chartData = useMemo(() => getChartData(), []); // Initial data only

    // Build chart options with error handling to prevent crashes
    let safeOptions: ChartOptions<'line'>;
    try {
      safeOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 200, // Smooth but fast
          easing: 'easeOutQuart',
        },
        interaction: {
          intersect: false,
          mode: 'index',
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'hsl(210, 65%, 17%)',
            titleColor: 'hsl(208, 100%, 95%)',
            bodyColor: 'hsl(208, 100%, 95%)',
            borderColor: 'hsl(203, 92%, 61%)',
            borderWidth: 1,
            padding: 12,
            displayColors: false,
          },
        },
        scales: {
          x: {
            display: true,
            grid: {
              color: 'hsla(210, 50%, 25%, 0.5)',
            },
            ticks: {
              color: 'hsl(208, 100%, 81%)',
            },
          },
          y: {
            display: true,
            beginAtZero: true,
            grid: {
              color: 'hsla(210, 50%, 25%, 0.5)',
            },
            ticks: {
              color: 'hsl(208, 100%, 81%)',
              precision: 0,
            },
          },
        },
      };
    } catch (e) {
      console.error('AttackTimeline: building chart options failed:', e);
      safeOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
        },
        scales: {
          x: {
            display: true,
          },
          y: {
            display: true,
            beginAtZero: true,
          },
        },
      };
    }

    return (
      <Card className="bg-panel border-border">
        <CardHeader>
          <CardTitle className="font-display">Attack Timeline (24h)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <Line
              ref={(node) => {
                // react-chartjs-2 v5+ ref directly gives us the Chart instance
                if (node) {
                  chartRef.current = node as unknown as Chart<'line'>;
                }
              }}
              data={chartData}
              options={safeOptions}
            />
          </div>
        </CardContent>
      </Card>
    );
  }
);

AttackTimeline.displayName = 'AttackTimeline';
