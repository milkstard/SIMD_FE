import { HubConnectionState } from '@microsoft/signalr';
import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { theme } from '@/app/theme';
import { SignalRProvider } from '@/realtime';
import { createConnection } from '@/realtime/createConnection';
import { createFakeConnection } from '@/test/fakeConnection';
import { appStatusItems, dashboardSummary, incidentSummary } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import DashboardRoute from './DashboardRoute';

vi.mock('@/realtime/createConnection', () => ({ createConnection: vi.fn() }));

let openTotal = dashboardSummary.openTotal;
let summaryRequests = 0;

function renderRoute() {
  const harness = createFakeConnection();
  harness.fake.start.mockImplementation(() => {
    harness.fake.state = HubConnectionState.Connected;
    return Promise.resolve();
  });
  vi.mocked(createConnection).mockReturnValue(harness.connection);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SignalRProvider>
            <DashboardRoute />
          </SignalRProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...harness, ...view };
}

const openTile = () => screen.getByRole('group', { name: 'Open' });
/** Lets pending requests and timers settle under fake timers. */
const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

// The first lazy Recharts import is slow in jsdom, more so under full-suite load.
vi.setConfig({ testTimeout: 20_000 });

describe('DashboardRoute', () => {
  beforeEach(() => {
    mockAuth();
    openTotal = 42;
    summaryRequests = 0;
    server.use(
      http.get('*/dashboard/summary', () => {
        summaryRequests += 1;
        return HttpResponse.json({ ...dashboardSummary, openTotal });
      }),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.mocked(createConnection).mockReset();
  });

  it('has the Monitor title and joins the dashboard group while mounted', async () => {
    const { fake, unmount } = renderRoute();

    expect(screen.getByRole('heading', { level: 1, name: 'Monitor' })).toBeInTheDocument();
    await within(openTile()).findByText('42');
    expect(fake.invoke).toHaveBeenCalledWith('JoinDashboard');

    unmount();
    expect(fake.invoke).toHaveBeenCalledWith('LeaveDashboard');
  });

  it('updates the tiles when DashboardChanged arrives', async () => {
    const { emit } = renderRoute();
    await within(openTile()).findByText('42');

    openTotal = 43;
    act(() => emit('DashboardChanged', {}));

    expect(await within(openTile()).findByText('43')).toBeInTheDocument();
  });

  it('updates one app status tile on AppStatusChanged without refetching', async () => {
    const requests: string[] = [];
    const record = ({ request }: { request: Request }) =>
      requests.push(new URL(request.url).pathname);
    server.events.on('request:start', record);
    const { emit } = renderRoute();
    const checkout = await screen.findByRole('group', { name: 'Checkout' });
    const catalog = screen.getByRole('group', { name: 'Catalog' });
    await within(openTile()).findByText('42');
    const catalogText = catalog.textContent;
    requests.length = 0;

    act(() =>
      emit('AppStatusChanged', {
        ...appStatusItems[0],
        status: 'Operational',
        openIncidents: 0,
      }),
    );

    expect(await within(checkout).findByText('Operational')).toBeInTheDocument();
    expect(within(checkout).getByText('No open incidents')).toBeInTheDocument();
    expect(catalog.textContent).toBe(catalogText);
    expect(requests).toEqual([]);
    server.events.removeListener('request:start', record);
  });

  it('refreshes tile counts on DashboardChanged when no status changed', async () => {
    const { emit } = renderRoute();
    const catalog = await screen.findByRole('group', { name: 'Catalog' });
    expect(within(catalog).getByText('12 open')).toBeInTheDocument();

    server.use(
      http.get('*/dashboard/app-status', () =>
        HttpResponse.json([{ ...appStatusItems[1], openIncidents: 13 }]),
      ),
    );
    act(() => emit('DashboardChanged', {}));

    expect(await screen.findByText('13 open')).toBeInTheDocument();
  });

  it('leaves the KPIs and severity chart on 7 days when the trend switches to 30', async () => {
    server.resetHandlers();
    renderRoute();
    await within(openTile()).findByText('42');
    const severity = await screen.findByRole('list', { name: 'Open incidents by severity' });
    const severityText = severity.textContent;

    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('table', { name: /reported/i })).getAllByRole('row'),
      ).toHaveLength(31),
    );

    expect(within(openTile()).getByText('42')).toBeInTheDocument();
    expect(severity.textContent).toBe(severityText);
  });

  it('lists the SLA breaches and refetches them every 30 s while offline', async () => {
    vi.useFakeTimers();
    let breachRequests = 0;
    server.use(
      http.get('*/incidents', () => {
        breachRequests += 1;
        // The second request fails: the rows already on screen must stay.
        if (breachRequests > 1) return new HttpResponse(null, { status: 500 });
        return HttpResponse.json({ items: [incidentSummary(0)], nextCursor: null });
      }),
    );
    const { fake, fire } = renderRoute();
    await advance(100);
    const breaches = screen.getByRole('region', { name: 'SLA breaches' });
    expect(within(breaches).getByRole('link', { name: 'INC-3001' })).toBeInTheDocument();

    fake.start.mockImplementation(() => Promise.reject(new Error('down')));
    fake.state = HubConnectionState.Disconnected;
    act(() => fire('close'));
    await advance(30_000);
    await advance(100);

    expect(breachRequests).toBe(2);
    expect(within(breaches).getByRole('link', { name: 'INC-3001' })).toBeInTheDocument();
    expect(within(breaches).getByText(/Showing the last rows/)).toBeInTheDocument();
  });

  it('does not poll while live', async () => {
    vi.useFakeTimers();
    renderRoute();
    await advance(100);
    const before = summaryRequests;
    expect(before).toBeGreaterThan(0);

    await advance(90_000);

    expect(summaryRequests).toBe(before);
  });

  it('keeps the values on screen and refetches every 30 s while offline', async () => {
    vi.useFakeTimers();
    const { fake, fire } = renderRoute();
    await advance(100);
    const before = summaryRequests;
    expect(before).toBeGreaterThan(0);

    // The connection drops for good and retries keep failing.
    fake.start.mockImplementation(() => Promise.reject(new Error('down')));
    fake.state = HubConnectionState.Disconnected;
    act(() => fire('close'));
    expect(within(openTile()).getByText('42')).toBeInTheDocument();

    openTotal = 40;
    await advance(30_000);

    expect(summaryRequests).toBe(before + 1);
    await advance(100); // let the response reach the screen
    expect(within(openTile()).getByText('40')).toBeInTheDocument();
  });
});
