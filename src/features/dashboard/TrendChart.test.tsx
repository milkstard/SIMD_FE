import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { theme } from '@/app/theme';
import { dashboardSummary } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import { TrendChart } from './TrendChart';

const SUMMARY = '*/dashboard/summary';

function renderChart() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <TrendChart />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

const rows = async () =>
  within(await screen.findByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => Array.from(row.children, (cell) => cell.textContent));
const button = (name: string) => screen.getByRole('button', { name });

// The first lazy Recharts import is slow in jsdom, more so under full-suite load.
vi.setConfig({ testTimeout: 20_000 });

describe('TrendChart', () => {
  const ranges: (string | null)[] = [];
  const record = ({ request }: { request: Request }) =>
    ranges.push(new URL(request.url).searchParams.get('range'));

  beforeEach(() => {
    mockAuth();
    ranges.length = 0;
    server.events.on('request:start', record);
  });
  afterEach(() => {
    server.events.removeListener('request:start', record);
    vi.restoreAllMocks();
  });

  it('defaults to 7 days and tables each day with both series', async () => {
    renderChart();

    const table = await rows();
    expect(table).toHaveLength(7);
    expect(table[0]).toEqual(['13 Oct', '1', '0']);
    expect(table[6]).toEqual(['19 Oct', '7', '6']);
    expect(button('7 days')).toHaveAttribute('aria-pressed', 'true');
    expect(ranges).toEqual(['7d']);
  });

  it('requests 30 days when chosen and ignores a second click on the pressed button', async () => {
    renderChart();
    await rows();

    await userEvent.click(button('30 days'));
    await vi.waitFor(async () => expect(await rows()).toHaveLength(30));
    await userEvent.click(button('30 days'));

    expect(button('30 days')).toHaveAttribute('aria-pressed', 'true');
    expect(ranges).toEqual(['7d', '30d']);
  });

  it('tells the lines apart by dash pattern and legend, not colour alone', async () => {
    const { container } = renderChart();

    await vi.waitFor(
      () => expect(container.querySelectorAll('.recharts-line-curve')).toHaveLength(2),
      { timeout: 10_000 },
    );
    const [reported, resolved] = container.querySelectorAll('.recharts-line-curve');
    expect(reported).not.toHaveAttribute('stroke-dasharray');
    expect(resolved).toHaveAttribute('stroke-dasharray', '6 4');
    expect(screen.getByText('Reported (solid)')).toBeInTheDocument();
    expect(screen.getByText('Resolved (dashed)')).toBeInTheDocument();
  });

  it('says "No data" for an empty trend and keeps the toggle', async () => {
    server.use(http.get(SUMMARY, () => HttpResponse.json({ ...dashboardSummary, trend: [] })));
    renderChart();

    expect(await screen.findByText('No data')).toBeInTheDocument();
    expect(button('30 days')).toBeEnabled();
  });

  it('retries a failed 30-day load without showing 7-day figures under it', async () => {
    renderChart();
    await rows();
    server.use(http.get(SUMMARY, () => new HttpResponse(null, { status: 500 })));

    await userEvent.click(button('30 days'));

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the trend chart.");
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    server.resetHandlers();
    await userEvent.click(button('Retry'));
    await vi.waitFor(async () => expect(await rows()).toHaveLength(30));
  });
});
