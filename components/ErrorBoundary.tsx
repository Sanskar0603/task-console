import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Class component is required here — React has no hook-based equivalent of
 * `getDerivedStateFromError`/`componentDidCatch` as of React 18.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    // In production this would report to an observability service.
    console.error('[ErrorBoundary] caught render error:', error, info.componentStack);
  }

  private readonly reset = (): void => {
    this.setState({ error: null });
  };

  public override render(): ReactNode {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback(this.state.error, this.reset);
      return (
        <div role="alert" className="p-6 text-center text-sm text-red-300">
          <p className="font-medium">This section crashed.</p>
          <p className="mt-1 text-zinc-500">{this.state.error.message}</p>
          <button
            type="button"
            onClick={this.reset}
            className="mt-3 rounded-md bg-surface-raised px-3 py-1.5 text-sm font-medium text-zinc-100 ring-1 ring-inset ring-surface-border hover:bg-surface-border"
          >
            Reset
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
