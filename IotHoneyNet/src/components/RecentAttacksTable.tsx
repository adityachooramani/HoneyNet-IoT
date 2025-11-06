/**
 * Recent attacks table with search, sort, and export
 * 
 * Performance optimizations:
 * - Memoized row component to prevent unnecessary re-renders
 * - Highlight animation for new attacks (respects prefers-reduced-motion)
 * - Efficient filtering with useMemo
 */

import React, { useState, useMemo, memo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Download, Search, Eye } from 'lucide-react';
import type { Attack } from '@/lib/types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface RecentAttacksTableProps {
  attacks: Attack[];
  loading?: boolean;
}

const severityColors = {
  Low: 'bg-blue-500/20 text-blue-400 border-blue-500',
  Medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500',
  High: 'bg-orange-500/20 text-orange-400 border-orange-500',
  Critical: 'bg-destructive/20 text-destructive border-destructive',
} as const;

/**
 * Memoized attack row component
 * Only re-renders if the attack object reference changes
 */
interface AttackRowProps {
  attack: Attack;
}

const AttackRow = memo<AttackRowProps>(({ attack }) => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (
    <motion.tr
      initial={prefersReducedMotion ? false : { backgroundColor: 'hsl(203, 92%, 61%, 0.3)' }}
      animate={{ backgroundColor: 'transparent' }}
      transition={{ duration: prefersReducedMotion ? 0 : 1.5, ease: 'easeOut' }}
      className="hover:bg-sidebar-accent/50 transition-colors"
    >
      <TableCell className="font-mono text-sm">
        {format(new Date(attack.timestamp), 'MMM dd, HH:mm:ss')}
      </TableCell>
      <TableCell className="font-mono">{attack.source_ip}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="text-xl">{attack.country_code || ''}</span>
          {attack.country || 'Unknown'}
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="font-mono">
          {attack.method || 'GET'}
        </Badge>
      </TableCell>
      <TableCell className="font-mono text-sm max-w-[200px] truncate">
        {attack.path || '/'}
      </TableCell>
      <TableCell>
        <Badge className={cn('border', severityColors[attack.severity as keyof typeof severityColors] || severityColors.Low)}>
          {attack.severity || 'Low'}
        </Badge>
      </TableCell>
      <TableCell>
        <Badge variant="outline">{attack.status || 'detected'}</Badge>
      </TableCell>
      <TableCell className="text-right">
        <Button variant="ghost" size="sm" className="gap-2">
          <Eye className="w-4 h-4" />
          Details
        </Button>
      </TableCell>
    </motion.tr>
  );
}, (prevProps, nextProps) => {
  // Custom comparison: only re-render if attack id or timestamp changes
  return prevProps.attack.id === nextProps.attack.id && 
         prevProps.attack.timestamp === nextProps.attack.timestamp;
});

AttackRow.displayName = 'AttackRow';

export const RecentAttacksTable: React.FC<RecentAttacksTableProps> = ({ attacks, loading }) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Memoized filtered attacks
  const filteredAttacks = useMemo(() => {
    if (!searchTerm) return attacks;
    
    const term = searchTerm.toLowerCase();
    return attacks.filter(
      (attack) =>
        attack.source_ip.toLowerCase().includes(term) ||
        (attack.country || '').toLowerCase().includes(term) ||
        (attack.method || '').toLowerCase().includes(term) ||
        (attack.path || '').toLowerCase().includes(term)
    );
  }, [attacks, searchTerm]);

  const exportToCSV = () => {
    const headers = ['Timestamp', 'Source IP', 'Country', 'Method', 'Path', 'Severity', 'Status'];
    const rows = filteredAttacks.map((a) => [
      a.timestamp,
      a.source_ip,
      a.country || '',
      a.method || 'GET',
      a.path || '/',
      a.severity || 'Low',
      a.status || 'detected',
    ]);

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attacks-${format(new Date(), 'yyyy-MM-dd-HH-mm')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="bg-panel border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-display">Recent Attacks</CardTitle>
            <CardDescription className="text-muted-foreground">
              Last {attacks.length} detected threats
            </CardDescription>
          </div>
          <Button onClick={exportToCSV} variant="outline" size="sm" className="gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by IP, country, method, or path..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-background border-border"
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead>Timestamp</TableHead>
                <TableHead>Source IP</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Loading attacks...
                  </TableCell>
                </TableRow>
              ) : filteredAttacks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No attacks found
                  </TableCell>
                </TableRow>
              ) : (
                filteredAttacks.map((attack) => (
                  <AttackRow key={attack.id} attack={attack} />
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};
