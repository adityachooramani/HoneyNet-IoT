/**
 * Live attack feed page with continuous stream
 */

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pause, Play, Filter } from 'lucide-react';
import { useLiveAttacks } from '@/hooks/useLiveAttacks';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const LiveFeed: React.FC = () => {
  const { attacks } = useLiveAttacks();
  const [paused, setPaused] = useState(false);
  const [displayedAttacks, setDisplayedAttacks] = useState(attacks);

  React.useEffect(() => {
    if (!paused) {
      setDisplayedAttacks(attacks);
    }
  }, [attacks, paused]);

  const severityColors = {
    Low: 'bg-blue-500/20 text-blue-400 border-blue-500',
    Medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500',
    High: 'bg-orange-500/20 text-orange-400 border-orange-500',
    Critical: 'bg-destructive/20 text-destructive border-destructive',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Live Attack Feed</h1>
          <p className="text-muted-foreground mt-1">Real-time threat monitoring</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setPaused(!paused)}
            className="gap-2"
          >
            {paused ? (
              <>
                <Play className="w-4 h-4" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            )}
          </Button>
          <Button variant="outline" className="gap-2">
            <Filter className="w-4 h-4" />
            Filter
          </Button>
        </div>
      </div>

      <div className="space-y-3 max-h-[calc(100vh-200px)] overflow-y-auto">
        <AnimatePresence mode="popLayout">
          {displayedAttacks.slice(0, 50).map((attack) => (
            <motion.div
              key={attack.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-panel border-border hover:border-primary/50 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <Badge className={cn('border', severityColors[attack.severity])}>
                          {attack.severity}
                        </Badge>
                        <Badge variant="outline" className="font-mono">
                          {attack.method}
                        </Badge>
                        <span className="text-sm text-muted-foreground font-mono">
                          {format(new Date(attack.timestamp), 'HH:mm:ss')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{attack.country_code}</span>
                        <span className="font-medium">{attack.source_ip}</span>
                        <span className="text-muted-foreground">→</span>
                        <span className="font-mono text-sm text-muted-foreground">
                          {attack.path}
                        </span>
                      </div>
                      {attack.user_agent && (
                        <p className="text-sm text-muted-foreground truncate">
                          {attack.user_agent}
                        </p>
                      )}
                    </div>
                    <Button variant="ghost" size="sm">
                      Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LiveFeed;
