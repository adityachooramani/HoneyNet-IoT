/**
 * Type definitions for IoT Honeypot Dashboard
 */

export interface AttackObject {
  id: string;
  timestamp: string;
  source_ip: string;
  country: string;
  country_code: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  method: string;
  path: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'detected' | 'blocked' | 'analyzed';
  user_agent?: string;
  payload?: string;
}

export interface DeviceObject {
  id: string;
  name: string;
  type: string;
  status: 'online' | 'offline';
  ip: string;
  attacks: number;
  last_seen: string;
}

export interface StatsObject {
  total_attacks: number;
  blocked_attacks: number;
  active_devices: number;
  unique_ips: number;
  threat_level: 'Low' | 'Medium' | 'High' | 'Critical';
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface AnalyticsStats {
  attack_types: Record<string, number>;
  top_countries: Array<{ country: string; count: number }>;
  hourly_trend: Array<{ hour: string; count: number }>;
  daily_trend: Array<{ date: string; count: number }>;
}

export interface SocketStatus {
  connected: boolean;
  message?: string;
  server_time?: string;
}

export type TimeRange = '24h' | '7d' | '30d' | 'custom';

/**
 * Attack type alias matching backend schema
 * Used for real-time attack data
 */
export type Attack = {
  id: string;
  timestamp: string;      // ISO string
  source_ip: string;
  country?: string;
  country_code?: string;
  isp?: string;
  method?: string;
  path?: string;
  severity?: 'Low' | 'High' | 'Medium' | 'Critical' | string;
  status?: 'detected' | 'blocked' | 'analyzed' | string;
  user_agent?: string;
  payload?: string;
  latitude?: number | null;
  longitude?: number | null;
};

// Ensure AttackObject is compatible with Attack
export type AttackObject = Attack;
