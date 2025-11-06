/**
 * API client for IoT Honeypot Dashboard
 * Handles all REST API calls to the backend
 */

import { getApiBase, isMockMode } from './config';
import type { ApiResponse, StatsObject, AttackObject, DeviceObject, AnalyticsStats } from './types';

class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = getApiBase();
  }

  updateBaseUrl(url: string) {
    this.baseUrl = url;
  }

  private async fetchApi<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  async getStats(): Promise<ApiResponse<StatsObject>> {
    return this.fetchApi<StatsObject>('/api/stats');
  }

  async getAttacks(limit: number = 50): Promise<ApiResponse<AttackObject[]>> {
    return this.fetchApi<AttackObject[]>(`/api/attacks?limit=${limit}`);
  }

  async getDevices(): Promise<ApiResponse<DeviceObject[]>> {
    return this.fetchApi<DeviceObject[]>('/api/devices');
  }

  async getAnalytics(range: string = '24h'): Promise<ApiResponse<AnalyticsStats>> {
    return this.fetchApi<AnalyticsStats>(`/api/attacks/stats?range=${range}`);
  }
}

export const apiClient = new ApiClient();
