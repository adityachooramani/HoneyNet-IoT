/**
 * Devices page with grid of honeypot device cards
 */

import React from 'react';
import { DeviceCard } from '@/components/DeviceCard';
import { useApi } from '@/hooks/useApi';
import { apiClient } from '@/lib/api';
import type { DeviceObject } from '@/lib/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

const Devices: React.FC = () => {
  const { data: devices, loading, error } = useApi<DeviceObject[]>({
    fetchFn: () => apiClient.getDevices(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold">Honeypot Devices</h1>
        <p className="text-muted-foreground mt-1">
          Monitor all active honeypot endpoints
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading devices...
        </div>
      ) : devices && devices.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {devices.map((device) => (
            <DeviceCard key={device.id} device={device} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          No devices found
        </div>
      )}
    </div>
  );
};

export default Devices;
