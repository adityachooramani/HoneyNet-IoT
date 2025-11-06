/**
 * Error Boundary component to catch React errors and prevent full app crashes
 * Wraps components that might throw (e.g., chart components)
 */

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message?: string;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          style={{
            padding: '20px',
            color: '#f87171',
            backgroundColor: '#1f2937',
            borderRadius: '8px',
            border: '1px solid #ef4444',
          }}
        >
          <h3 style={{ marginTop: 0 }}>Component failed to render</h3>
          <p style={{ marginBottom: 0 }}>
            {this.state.message || 'An unexpected error occurred'}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

