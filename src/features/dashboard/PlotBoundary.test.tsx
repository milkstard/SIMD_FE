import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { theme } from '@/app/theme';
import { mockAuth } from '@/test/renderWithProviders';
import { SeverityChart } from './SeverityChart';

// Stands in for a plot chunk that cannot be downloaded.
vi.mock('./SeverityPlot', () => {
  throw new Error('chunk failed');
});

// The first lazy Recharts import is slow in jsdom, more so under full-suite load.
vi.setConfig({ testTimeout: 20_000 });

describe('a plot that fails to load', () => {
  beforeEach(() => {
    mockAuth();
    // React reports the caught error on the console.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows an error in its own card and keeps the text alternative', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <SeverityChart />
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't draw this chart.");
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Open by severity' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Open incidents by severity' })).toBeInTheDocument();
  });
});
