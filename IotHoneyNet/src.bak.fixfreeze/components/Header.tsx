/**
 * Header component with menu toggle, notifications, and connection status
 */

import React from 'react';
import { Menu, Bell, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSocket } from './SocketProvider';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface HeaderProps {
  onMenuToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuToggle }) => {
  const { status } = useSocket();

  return (
    <header className="h-16 bg-panel border-b border-sidebar-border flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuToggle}
          className="text-foreground hover:bg-sidebar-accent lg:hidden"
          aria-label="Toggle menu"
        >
          <Menu className="w-5 h-5" />
        </Button>
        
        <h1 className="font-display font-semibold text-xl hidden md:block">
          IoT Honeypot Dashboard
        </h1>
      </div>

      <div className="flex items-center gap-4">
        {/* Connection Status */}
        <Badge
          variant={status.connected ? 'default' : 'destructive'}
          className={cn(
            'gap-2 px-3 py-1',
            status.connected && 'bg-success/20 text-success border-success'
          )}
        >
          <Circle
            className={cn('w-2 h-2 fill-current', status.connected && 'animate-pulse')}
          />
          {status.connected ? 'Live' : 'Offline'}
        </Badge>

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          className="text-foreground hover:bg-sidebar-accent relative"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
        </Button>

        {/* User Avatar */}
        <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary flex items-center justify-center">
          <span className="text-primary text-sm font-medium">A</span>
        </div>
      </div>
    </header>
  );
};
