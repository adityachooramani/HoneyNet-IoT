/**
 * Collapsible sidebar navigation component
 */

import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Radio, 
  Smartphone, 
  BarChart3, 
  Settings, 
  Info,
  Shield 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/live-feed', label: 'Live Feed', icon: Radio },
  { path: '/devices', label: 'Devices', icon: Smartphone },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Settings },
  { path: '/about', label: 'About', icon: Info },
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  return (
    <motion.aside
      className={cn(
        'bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
      initial={false}
      animate={{ width: collapsed ? 64 : 256 }}
    >
      {/* Logo/Brand */}
      <div className="h-16 flex items-center justify-center px-4 border-b border-sidebar-border">
        <Shield className={cn('text-primary transition-all', collapsed ? 'w-6 h-6' : 'w-8 h-8')} />
        {!collapsed && (
          <motion.span
            className="ml-3 font-display font-bold text-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            IoT Honeypot
          </motion.span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-6 overflow-y-auto">
        <ul className="space-y-1 px-2">
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center px-3 py-3 rounded-lg transition-all duration-200',
                    'hover:bg-sidebar-accent text-sidebar-foreground',
                    isActive && 'bg-sidebar-accent text-primary font-medium glow-accent'
                  )
                }
              >
                <item.icon className={cn('flex-shrink-0', collapsed ? 'w-6 h-6' : 'w-5 h-5')} />
                {!collapsed && (
                  <motion.span
                    className="ml-3"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                  >
                    {item.label}
                  </motion.span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </motion.aside>
  );
};
