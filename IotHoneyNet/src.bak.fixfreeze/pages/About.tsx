/**
 * About page with project information and setup instructions
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, Github, Mail, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

const About: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-display font-bold">About</h1>
        <p className="text-muted-foreground mt-1">
          IoT Honeypot Dashboard - Real-time threat monitoring
        </p>
      </div>

      <Card className="bg-panel border-border">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary/20">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <div>
              <CardTitle className="font-display text-2xl">IoT Honeypot Dashboard</CardTitle>
              <p className="text-muted-foreground">Version 1.0.0</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="font-display font-semibold text-lg mb-2">About This Project</h3>
            <p className="text-muted-foreground">
              A professional, real-time monitoring dashboard for IoT honeypot systems. 
              Track attacks, analyze patterns, and protect your infrastructure with 
              comprehensive threat intelligence and visualization tools.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-lg mb-2">Features</h3>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                Real-time attack monitoring with WebSocket integration
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                Interactive charts and data visualization
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                Device management and status tracking
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                Comprehensive analytics and reporting
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                Export capabilities for further analysis
              </li>
            </ul>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="gap-2">
              <Github className="w-4 h-4" />
              GitHub
              <ExternalLink className="w-3 h-3" />
            </Button>
            <Button variant="outline" className="gap-2">
              <Mail className="w-4 h-4" />
              Contact
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-panel border-border">
        <CardHeader>
          <CardTitle className="font-display">Backend Integration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-display font-semibold mb-2">Quick Start</h3>
            <div className="bg-background rounded-lg p-4 font-mono text-sm space-y-2">
              <div className="text-muted-foreground"># Create .env.local file</div>
              <div>VITE_API_BASE=http://localhost:5000</div>
              <div>VITE_WS_BASE=http://localhost:5000</div>
            </div>
          </div>

          <div>
            <h3 className="font-display font-semibold mb-2">Required Backend Endpoints</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 font-mono">
                <span className="text-success">GET</span>
                <span className="text-muted-foreground">/api/stats</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-success">GET</span>
                <span className="text-muted-foreground">/api/attacks?limit=50</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-success">GET</span>
                <span className="text-muted-foreground">/api/devices</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-success">GET</span>
                <span className="text-muted-foreground">/api/attacks/stats?range=24h</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display font-semibold mb-2">WebSocket Events</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 font-mono">
                <span className="text-primary">→</span>
                <span className="text-muted-foreground">status</span>
                <span className="text-xs text-muted-foreground ml-2">Connection status</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-primary">→</span>
                <span className="text-muted-foreground">new_attack</span>
                <span className="text-xs text-muted-foreground ml-2">Real-time attack notification</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-destructive">←</span>
                <span className="text-muted-foreground">request_latest_attacks</span>
                <span className="text-xs text-muted-foreground ml-2">Request recent attacks</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default About;
