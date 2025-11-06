/**
 * Device card component showing honeypot status
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Smartphone,
  Router,
  Camera,
  Tv,
  Circle,
  Eye,
} from 'lucide-react';
import type { DeviceObject } from '@/lib/types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface DeviceCardProps {
  device: DeviceObject;
}

const deviceIcons = {
  camera: Camera,
  router: Router,
  tv: Tv,
  smartphone: Smartphone,
};

export const DeviceCard: React.FC<DeviceCardProps> = ({ device }) => {
  const Icon = deviceIcons[device.type as keyof typeof deviceIcons] || Smartphone;
  const isOnline = device.status === 'online';

  return (
    <Card className="bg-panel border-border hover:border-primary/50 transition-all duration-200 hover:scale-105">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={cn(
              'p-3 rounded-lg',
              isOnline ? 'bg-success/20' : 'bg-muted/20'
            )}>
              <Icon className={cn(
                'w-6 h-6',
                isOnline ? 'text-success' : 'text-muted-foreground'
              )} />
            </div>
            <div>
              <CardTitle className="text-lg font-display">{device.name}</CardTitle>
              <p className="text-sm text-muted-foreground capitalize">{device.type}</p>
            </div>
          </div>
          <Badge
            variant={isOnline ? 'default' : 'secondary'}
            className={cn(
              'gap-1',
              isOnline && 'bg-success/20 text-success border-success'
            )}
          >
            <Circle className={cn('w-2 h-2 fill-current', isOnline && 'animate-pulse')} />
            {device.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">IP Address</span>
            <span className="font-mono">{device.ip}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Attacks</span>
            <span className="font-semibold text-destructive">{device.attacks}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Last Seen</span>
            <span className="font-mono text-xs">
              {format(new Date(device.last_seen), 'MMM dd, HH:mm')}
            </span>
          </div>
        </div>
        <Button variant="outline" className="w-full gap-2" size="sm">
          <Eye className="w-4 h-4" />
          View Details
        </Button>
      </CardContent>
    </Card>
  );
};
