/**
 * Application configuration
 * Reads from environment variables with fallback defaults
 */

export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';
export const WS_BASE = import.meta.env.VITE_WS_BASE || 'http://localhost:5000';

// Mock mode is controlled by user settings, not default
export const isMockMode = (): boolean => {
  if (import.meta.env.DEV) {
    return localStorage.getItem('mockMode') === 'true';
  }
  return false;
};

export const setMockMode = (enabled: boolean): void => {
  localStorage.setItem('mockMode', String(enabled));
};

// API base URL can be overridden by user at runtime
export const getApiBase = (): string => {
  return localStorage.getItem('apiBase') || API_BASE;
};

export const setApiBase = (url: string): void => {
  localStorage.setItem('apiBase', url);
};

export const getWsBase = (): string => {
  return localStorage.getItem('wsBase') || WS_BASE;
};

export const setWsBase = (url: string): void => {
  localStorage.setItem('wsBase', url);
};
