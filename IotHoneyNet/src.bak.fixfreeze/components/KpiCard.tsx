/**
 * KPI card component with animated counter using react-countup
 * 
 * Features:
 * - Animated number transitions using react-countup
 * - Delta indicator with color coding
 * - Subtle glow effect on value change
 * - Respects prefers-reduced-motion
 */

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import CountUp from 'react-countup';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  delta?: number;
  variant?: 'default' | 'success' | 'danger';
}

export const KpiCard: React.FC<KpiCardProps> = ({ 
  label, 
  value, 
  icon: Icon, 
  delta,
  variant = 'default' 
}) => {
  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const glowClass = variant === 'success' ? 'glow-success' : variant === 'danger' ? 'glow-danger' : 'glow-accent';

  return (
    <Card className={cn('p-6 bg-panel border-border hover:scale-105 transition-transform duration-200', glowClass)}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-muted-foreground text-sm font-medium mb-2">{label}</p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
          >
            <CountUp
              end={value}
              duration={prefersReducedMotion ? 0 : 1.5}
              separator=","
              decimals={0}
              className="text-4xl font-display font-bold text-foreground"
            />
          </motion.div>
          {delta !== undefined && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            >
              <p className={cn(
                'text-sm mt-2 font-medium',
                delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : 'text-muted-foreground'
              )}>
                {delta > 0 ? '+' : ''}{delta}% from last hour
              </p>
            </motion.div>
          )}
        </div>
        <div className={cn(
          'p-3 rounded-lg',
          variant === 'success' ? 'bg-success/20' : variant === 'danger' ? 'bg-destructive/20' : 'bg-primary/20'
        )}>
          <Icon className={cn(
            'w-6 h-6',
            variant === 'success' ? 'text-success' : variant === 'danger' ? 'text-destructive' : 'text-primary'
          )} />
        </div>
      </div>
    </Card>
  );
};
