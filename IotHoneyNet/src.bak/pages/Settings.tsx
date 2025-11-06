/**
 * Settings page for API configuration
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { getApiBase, setApiBase, getWsBase, setWsBase, isMockMode, setMockMode } from '@/lib/config';
import { toast } from '@/hooks/use-toast';
import { Save, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

const Settings: React.FC = () => {
  const [apiBaseUrl, setApiBaseUrl] = useState(getApiBase());
  const [wsBaseUrl, setWsBaseUrl] = useState(getWsBase());
  const [mockEnabled, setMockEnabled] = useState(isMockMode());

  const handleSave = () => {
    setApiBase(apiBaseUrl);
    setWsBase(wsBaseUrl);
    setMockMode(mockEnabled);
    
    toast({
      title: 'Settings saved',
      description: 'Configuration updated. Refresh the page to apply changes.',
    });

    setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-display font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure backend connection and preferences</p>
      </div>

      <Card className="bg-panel border-border">
        <CardHeader>
          <CardTitle className="font-display">Backend Configuration</CardTitle>
          <CardDescription>
            Configure the API and WebSocket endpoints for real-time data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="apiBase">API Base URL</Label>
            <Input
              id="apiBase"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="http://localhost:5000"
              className="bg-background border-border"
            />
            <p className="text-sm text-muted-foreground">
              REST API endpoint for fetching stats, attacks, and devices
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="wsBase">WebSocket Base URL</Label>
            <Input
              id="wsBase"
              value={wsBaseUrl}
              onChange={(e) => setWsBaseUrl(e.target.value)}
              placeholder="http://localhost:5000"
              className="bg-background border-border"
            />
            <p className="text-sm text-muted-foreground">
              WebSocket endpoint for real-time attack notifications
            </p>
          </div>

          {import.meta.env.DEV && (
            <>
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Development mode detected. Mock mode is available for offline testing.
                </AlertDescription>
              </Alert>

              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="mockMode">Mock Mode (Dev Only)</Label>
                  <p className="text-sm text-muted-foreground">
                    Enable mock data when backend is unavailable
                  </p>
                </div>
                <Switch
                  id="mockMode"
                  checked={mockEnabled}
                  onCheckedChange={setMockEnabled}
                />
              </div>
            </>
          )}

          <Button onClick={handleSave} className="gap-2">
            <Save className="w-4 h-4" />
            Save Configuration
          </Button>
        </CardContent>
      </Card>

      <Card className="bg-panel border-border">
        <CardHeader>
          <CardTitle className="font-display">Notification Preferences</CardTitle>
          <CardDescription>
            Configure how you receive alerts
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-0.5">
              <Label>High Severity Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Get notified for high and critical attacks
              </p>
            </div>
            <Switch defaultChecked />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-0.5">
              <Label>Sound Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Play sound for new attacks
              </p>
            </div>
            <Switch />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-0.5">
              <Label>Desktop Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Show browser notifications
              </p>
            </div>
            <Switch />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Settings;
