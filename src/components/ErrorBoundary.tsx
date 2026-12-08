import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 text-[var(--fg)]">
          <div className="ios-glass max-w-md w-full rounded-[26px] p-6 flex flex-col gap-3 text-center">
            <h1 className="font-display font-bold text-[22px] tracking-[-0.02em]">
              Something went wrong
            </h1>
            <p className="text-[14px] text-[var(--muted)]">
              Unable to sync tournament data right now. Reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 min-h-[44px] px-5 py-2 rounded-full text-[14px] font-semibold bg-[var(--court)] text-[var(--court-ink)]"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
