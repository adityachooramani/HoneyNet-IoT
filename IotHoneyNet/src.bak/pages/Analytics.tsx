/**
 * Analytics page with charts and data visualization
 */

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { apiClient } from '@/lib/api';
import type { AnalyticsStats } from '@/lib/types';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const Analytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h');
  
  const { data: analytics, loading } = useApi<AnalyticsStats>({
    fetchFn: () => apiClient.getAnalytics(timeRange),
    dependencies: [timeRange],
  });

  const attackTypesData = {
    labels: Object.keys(analytics?.attack_types || {}),
    datasets: [
      {
        data: Object.values(analytics?.attack_types || {}),
        backgroundColor: [
          'hsla(203, 92%, 61%, 0.8)',
          'hsla(142, 71%, 58%, 0.8)',
          'hsla(0, 79%, 70%, 0.8)',
          'hsla(45, 100%, 51%, 0.8)',
          'hsla(280, 100%, 70%, 0.8)',
        ],
        borderColor: [
          'hsl(203, 92%, 61%)',
          'hsl(142, 71%, 58%)',
          'hsl(0, 79%, 70%)',
          'hsl(45, 100%, 51%)',
          'hsl(280, 100%, 70%)',
        ],
        borderWidth: 2,
      },
    ],
  };

  const topCountriesData = {
    labels: analytics?.top_countries?.map((c) => c.country) || [],
    datasets: [
      {
        label: 'Attacks',
        data: analytics?.top_countries?.map((c) => c.count) || [],
        backgroundColor: 'hsla(203, 92%, 61%, 0.8)',
        borderColor: 'hsl(203, 92%, 61%)',
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Analytics</h1>
          <p className="text-muted-foreground mt-1">Attack patterns and insights</p>
        </div>
        <div className="flex gap-2">
          {(['24h', '7d', '30d'] as const).map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'default' : 'outline'}
              onClick={() => setTimeRange(range)}
              size="sm"
            >
              {range.toUpperCase()}
            </Button>
          ))}
          <Button variant="outline" size="sm" className="gap-2">
            <Download className="w-4 h-4" />
            Export
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading analytics...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-panel border-border">
            <CardHeader>
              <CardTitle className="font-display">Attack Types Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] flex items-center justify-center">
                <Pie
                  data={attackTypesData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: {
                          color: 'hsl(208, 100%, 95%)',
                          padding: 12,
                        },
                      },
                      tooltip: {
                        backgroundColor: 'hsl(210, 65%, 17%)',
                        titleColor: 'hsl(208, 100%, 95%)',
                        bodyColor: 'hsl(208, 100%, 95%)',
                        borderColor: 'hsl(203, 92%, 61%)',
                        borderWidth: 1,
                      },
                    },
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-panel border-border">
            <CardHeader>
              <CardTitle className="font-display">Top Attacker Countries</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <Bar
                  data={topCountriesData}
                  options={{
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        display: false,
                      },
                      tooltip: {
                        backgroundColor: 'hsl(210, 65%, 17%)',
                        titleColor: 'hsl(208, 100%, 95%)',
                        bodyColor: 'hsl(208, 100%, 95%)',
                        borderColor: 'hsl(203, 92%, 61%)',
                        borderWidth: 1,
                      },
                    },
                    scales: {
                      x: {
                        grid: {
                          color: 'hsla(210, 50%, 25%, 0.5)',
                        },
                        ticks: {
                          color: 'hsl(208, 100%, 81%)',
                        },
                      },
                      y: {
                        grid: {
                          display: false,
                        },
                        ticks: {
                          color: 'hsl(208, 100%, 81%)',
                        },
                      },
                    },
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Analytics;
