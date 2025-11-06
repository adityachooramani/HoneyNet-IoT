/**
 * Toast notification manager for new attacks
 */

import React, { useEffect } from 'react';
import { useSocket } from './SocketProvider';
import { toast } from '@/hooks/use-toast';
import { AlertTriangle } from 'lucide-react';

export const ToastManager: React.FC = () => {
  const { latestAttack } = useSocket();

  useEffect(() => {
    if (latestAttack) {
      toast({
        title: 'New Attack Detected',
        description: `${latestAttack.method} request from ${latestAttack.country} (${latestAttack.source_ip})`,
        variant: latestAttack.severity === 'Critical' || latestAttack.severity === 'High' ? 'destructive' : 'default',
      });
    }
  }, [latestAttack]);

  return null;
};
