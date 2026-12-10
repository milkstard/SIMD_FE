import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { dashboardKeys } from '@/api/keys';
import { theme } from '@/app/theme';
import { dashboardSummary } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import { SeverityChart } from './SeverityChart';

const SUMMARY = '*/dashboard/summary';
const serveSummary = (body: object) => server.use(http.get(SUMMARY, () => HttpResponse.json(body)));
const failSummary = () =>
  server.use(http.get(SUMMARY, () => new HttpResponse(null, { status: 500 })));

function renderChart() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <SeverityChart />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...view, queryClient };
}

const card = () => screen.getByRole('region', { name: 'Open by severity' });
const listed = async () =>
  within(await screen.findByRole('list', { name: 'Open incidents by severity' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

// The first lazy Recharts import is slow in jsdom, more so under full-suite load.
vi.setConfig({ testTimeout: 20_000 });

describe('SeverityChart', () => {
  beforeEach(mockAuth);
  afterEach(() => vi.restoreAllMocks());

  it('lists the four counts in severity order, zeros included, from the 7-day summary', async () => {
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      requests.push(url.pathname.replace(/^.*(?=\/dashboard)/, '') + url.search);
    };
    server.events.on('request:start', record);
    serveSummary({ ...dashboardSummary, openBySeverity: { Low: 12, Critical: 2, Medium: 0 } });
    renderChart();

    expect(await listed()).toEqual(['Critical: 2', 'High: 0', 'Medium: 0', 'Low: 12']);
    expect(requests).toEqual(['/dashboard/summary?range=7d']);
    server.events.removeListener('request:start', record);
  });

  it('draws bars labelled in severity order, hidden from screen readers', async () => {
    const { container } = renderChart();

    await vi.waitFor(
      () => expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(4),
      { timeout: 10_000 },
    );
    const ticks = () =>
      Array.from(
        container.querySelectorAll(
          '.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value',
        ),
        (tick) => tick.textContent,
      );
    await vi.waitFor(() => expect(ticks()).toEqual(['Critical', 'High', 'Medium', 'Low']));
    expect(container.querySelector('.recharts-wrapper')?.closest('[aria-hidden="true"]')).not.toBe(
      null,
    );
  });

  it('fills each bar with its severity token', async () => {
    const { container } = renderChart();

    const fills = () =>
      Array.from(container.querySelectorAll('.recharts-bar-rectangle path'), (bar) =>
        bar.getAttribute('fill'),
      );
    await vi.waitFor(() => expect(fills()).toHaveLength(4), { timeout: 10_000 });
    ['sevCritical', 'sevHigh', 'sevMedium', 'sevLow'].forEach((token, index) =>
      expect(fills()[index]).toBe(`var(--mui-palette-${token})`),
    );
  });

  it('shows a skeleton while loading', () => {
    server.use(http.get(SUMMARY, () => delay('infinite')));
    renderChart();

    expect(card()).toHaveAttribute('aria-busy', 'true');
    expect(card().querySelector('.MuiSkeleton-root')).toBeInTheDocument();
  });

  it('says "No data" when the summary has no severity counts', async () => {
    serveSummary({ ...dashboardSummary, openBySeverity: null });
    renderChart();

    expect(await screen.findByText('No data')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('offers a retry when there is no data', async () => {
    failSummary();
    renderChart();
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the severity chart.");

    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await listed()).toContain('Critical: 2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the counts when a refetch fails', async () => {
    const { queryClient } = renderChart();
    await listed();

    failSummary();
    await act(() => queryClient.invalidateQueries({ queryKey: dashboardKeys.summaries() }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Showing the last values.');
    expect(await listed()).toContain('Critical: 2');
  });
});
