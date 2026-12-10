import { Component, type ReactNode } from 'react';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';

/**
 * Keeps a plot that fails (usually its chunk not downloading) inside its card, so the rest of the page
 * stays up. Retry reloads the page: `React.lazy` remembers a failed import for good.
 */
export class PlotBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <QueryErrorAlert
        message="Couldn't draw this chart."
        onRetry={() => window.location.reload()}
        retrying={false}
      />
    );
  }
}
