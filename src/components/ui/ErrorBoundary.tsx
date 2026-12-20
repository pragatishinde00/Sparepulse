import React from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    console.error('[SparePulse ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="sp-card rounded-2xl p-8 max-w-lg mx-auto my-8 text-center space-y-4">
          <span
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent)' }}
          >
            <AlertOctagon className="w-6 h-6" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-extrabold">Something went wrong on this screen</h2>
          <p className="text-xs font-mono" style={{ color: 'var(--sp-text-muted)' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--sp-blue)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
