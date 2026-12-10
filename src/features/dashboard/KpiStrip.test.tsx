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
import { KpiStrip } from './KpiStrip';

const SUMMARY = '*/dashboard/summary';
const serveSummary = (body: object) => server.use(http.get(SUMMARY, () => HttpResponse.json(body)));
const failSummary = () =>
  server.use(http.get(SUMMARY, () => new HttpResponse(null, { status: 500 })));

function renderStrip() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <KpiStrip />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return queryClient;
}

const tile = (name: string) => screen.getByRole('group', { name });

describe('KpiStrip', () => {
  const requests: URL[] = [];
  const record = ({ request }: { request: Request }) => requests.push(new URL(request.url));

  beforeEach(() => {
    mockAuth();
    requests.length = 0;
    server.events.on('request:start', record);
  });
  afterEach(() => {
    server.events.removeListener('request:start', record);
    vi.restoreAllMocks();
  });

  it('shows the four figures from the 7-day summary and nothing else is requested', async () => {
    const queryClient = renderStrip();

    expect(await within(tile('Open')).findByText('42')).toBeInTheDocument();
    expect(within(tile('Unassigned')).getByText('7')).toBeInTheDocument();
    expect(within(tile('SLA breached')).getByText('3')).toBeInTheDocument();
    expect(within(tile('MTTR this week')).getByText('1h 42m')).toBeInTheDocument();
    expect(requests.map((url) => url.pathname + url.search)).toEqual([
      expect.stringMatching(/\/dashboard\/summary\?range=7d$/),
    ]);
    expect(queryClient.getQueryData(dashboardKeys.summary('7d'))).toBeDefined();
  });

  it('alerts on SLA breaches above zero', async () => {
    renderStrip();
    await within(tile('SLA breached')).findByText('3');
    expect(tile('SLA breached')).toHaveAttribute('data-tone', 'alert');
    expect(within(tile('SLA breached')).getByTitle('Needs attention')).toBeInTheDocument();
    expect(tile('Open')).toHaveAttribute('data-tone', 'neutral');
  });

  it('stays neutral with no breaches and says "No data" without an MTTR', async () => {
    serveSummary({ ...dashboardSummary, slaBreached: 0, mttrMinutes: null });
    renderStrip();

    expect(await within(tile('MTTR this week')).findByText('No data')).toBeInTheDocument();
    expect(tile('SLA breached')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.queryByTitle('Needs attention')).not.toBeInTheDocument();
  });

  it('shows skeletons while loading', () => {
    server.use(http.get(SUMMARY, () => delay('infinite')));
    renderStrip();

    const section = screen.getByRole('region', { name: 'Key figures' });
    expect(section).toHaveAttribute('aria-busy', 'true');
    expect(section.querySelectorAll('.MuiSkeleton-root')).toHaveLength(4);
    expect(screen.queryByText('No data')).not.toBeInTheDocument();
  });

  it('offers a retry when there is no data', async () => {
    failSummary();
    renderStrip();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load the dashboard figures.",
    );

    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await within(await screen.findByRole('group', { name: 'Open' })).findByText('42'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the previous values when a refetch fails', async () => {
    const queryClient = renderStrip();
    await within(tile('Open')).findByText('42');

    failSummary();
    await act(() => queryClient.invalidateQueries({ queryKey: dashboardKeys.summaries() }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Showing the last values.');
    expect(within(tile('Open')).getByText('42')).toBeInTheDocument();

    serveSummary({ ...dashboardSummary, openTotal: 43 });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await within(tile('Open')).findByText('43')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
