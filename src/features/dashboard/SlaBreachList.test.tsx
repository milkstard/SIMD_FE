import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { theme } from '@/app/theme';
import { registerHandlers } from '@/realtime/handlers';
import { createFakeConnection } from '@/test/fakeConnection';
import { incidentSummary } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import { SlaBreachList } from './SlaBreachList';

const INCIDENTS = '*/incidents';

let requests: URL[] = [];
const record = ({ request }: { request: Request }) => requests.push(new URL(request.url));

/** `count` breached open rows, served with the contract's `offset:N` cursor. */
const breachedRows = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    ...incidentSummary(index),
    status: 'InProgress' as const,
    isSlaBreached: true,
  }));

const serve = (items: ReturnType<typeof breachedRows>) =>
  server.use(
    http.get(INCIDENTS, ({ request }) => {
      const offset = Number(
        new URL(request.url).searchParams.get('cursor')?.replace('offset:', '') ?? 0,
      );
      return HttpResponse.json({
        items: items.slice(offset, offset + 25),
        nextCursor: offset + 25 < items.length ? `offset:${offset + 25}` : null,
        totalCount: null,
      });
    }),
  );

const fail = () => server.use(http.get(INCIDENTS, () => new HttpResponse(null, { status: 500 })));

function renderList() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { connection, emit } = createFakeConnection();
  registerHandlers(connection, queryClient);
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SlaBreachList />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { emit };
}

const card = () => screen.getByRole('region', { name: 'SLA breaches' });
/** Body rows only (the first row is the header). */
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

vi.setConfig({ testTimeout: 20_000 });

describe('SlaBreachList', () => {
  beforeEach(() => {
    mockAuth();
    vi.stubEnv('TZ', 'UTC');
    requests = [];
    server.events.on('request:start', record);
  });
  afterEach(() => {
    server.events.removeListener('request:start', record);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('asks for breached incidents in every open status, most severe first', async () => {
    renderList();
    await screen.findByRole('table');

    const [url] = requests;
    expect(url.pathname).toMatch(/\/incidents$/);
    expect(url.searchParams.get('slaBreached')).toBe('true');
    expect(url.searchParams.get('sort')).toBe('severity');
    expect(url.searchParams.get('limit')).toBe('25');
    expect(url.searchParams.getAll('status')).toEqual([
      'New',
      'Triaged',
      'InProgress',
      'OnHold',
      'Reopened',
    ]);
    expect(url.searchParams.has('cursor')).toBe(false);
  });

  it('shows only what the server returns for that request', async () => {
    renderList();
    await screen.findByRole('table');

    // Default fixtures: every fifth row is breached; Resolved and Closed ones are filtered out.
    const expected = Array.from({ length: 60 }, (_, index) => incidentSummary(index))
      .filter((row) => row.isSlaBreached && row.status !== 'Resolved' && row.status !== 'Closed')
      .map((row) => row.number);
    const numbers = bodyRows().map((row) => within(row).getByRole('link').textContent);
    expect(numbers).toEqual(expected);
    expect(screen.getByText(`${expected.length} shown`)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load 25 more' })).not.toBeInTheDocument();
  });

  it('shows the columns, links the number and writes severity and status as words', async () => {
    serve(breachedRows(2));
    renderList();
    await screen.findByRole('table');

    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Number',
      'Title',
      'Application',
      'Severity',
      'Status',
      'Assignee',
      'Resolve due',
    ]);
    const [first, second] = bodyRows();
    expect(within(first).getByRole('link', { name: 'INC-3001' })).toHaveAttribute(
      'href',
      '/incidents/INC-3001',
    );
    for (const text of ['List incident 1', 'Checkout', 'Critical', 'In progress', 'Unassigned']) {
      expect(within(first).getByText(text)).toBeInTheDocument();
    }
    expect(within(first).getByText('18 Oct 16:00')).toHaveAttribute(
      'datetime',
      '2026-10-18T16:00:00.000Z',
    );
    expect(within(second).getByText('High')).toBeInTheDocument();
    expect(within(second).queryByText('Unassigned')).not.toBeInTheDocument();
  });

  it('scrolls the table inside its own focusable box', async () => {
    serve(breachedRows(1));
    renderList();
    const box = await screen.findByRole('group', { name: 'Breached incidents table' });

    expect(box).toHaveStyle({ overflowX: 'auto' });
    expect(box).toHaveAttribute('tabindex', '0');
  });

  it('loads the next 25 with the cursor and hides the button at the end', async () => {
    serve(breachedRows(30));
    renderList();
    await screen.findByText('25 shown');
    expect(bodyRows()).toHaveLength(25);

    await userEvent.click(screen.getByRole('button', { name: 'Load 25 more' }));

    expect(await screen.findByText('30 shown')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(30);
    expect(requests.at(-1)?.searchParams.get('cursor')).toBe('offset:25');
    expect(screen.queryByRole('button', { name: 'Load 25 more' })).not.toBeInTheDocument();
  });

  it('keeps the rows and offers a retry when the next page fails', async () => {
    serve(breachedRows(30));
    renderList();
    await screen.findByText('25 shown');
    fail();

    await userEvent.click(screen.getByRole('button', { name: 'Load 25 more' }));

    expect(
      await screen.findByText('The next breached incidents could not be loaded.'),
    ).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(25);
    expect(screen.queryByText(/Couldn't refresh/)).not.toBeInTheDocument();

    serve(breachedRows(30));
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('30 shown')).toBeInTheDocument();
  });

  it('still adds the next page when an event refetches the list mid-request', async () => {
    serve(breachedRows(30));
    const { emit } = renderList();
    await screen.findByText('25 shown');
    // Slow enough for the event to land while the next page is in flight.
    server.use(
      http.get(INCIDENTS, async ({ request }) => {
        const offset = Number(
          new URL(request.url).searchParams.get('cursor')?.replace('offset:', '') ?? 0,
        );
        await delay(100);
        return HttpResponse.json({
          items: breachedRows(30).slice(offset, offset + 25),
          nextCursor: offset + 25 < 30 ? `offset:${offset + 25}` : null,
        });
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Load 25 more' }));
    act(() => emit('DashboardChanged', {}));

    expect(await screen.findByText('30 shown', {}, { timeout: 5_000 })).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(30);
  });

  it('shows skeletons while loading', () => {
    server.use(http.get(INCIDENTS, () => delay('infinite')));
    renderList();

    expect(card()).toHaveAttribute('aria-busy', 'true');
    expect(card().querySelectorAll('.MuiSkeleton-root')).toHaveLength(5);
  });

  it('says so when nothing is breached', async () => {
    serve([]);
    renderList();

    expect(await screen.findByText('No breached incidents')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('retries inline after a failed first load', async () => {
    fail();
    renderList();
    expect(await screen.findByText("Couldn't load SLA breaches.")).toBeInTheDocument();

    serve(breachedRows(1));
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('link', { name: 'INC-3001' })).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load SLA breaches.")).not.toBeInTheDocument();
  });

  it('patches a row in place on IncidentUpdated without refetching', async () => {
    serve(breachedRows(2));
    const { emit } = renderList();
    await screen.findByRole('table');
    const before = requests.length;

    act(() =>
      emit('IncidentUpdated', {
        ...breachedRows(1)[0],
        status: 'OnHold',
        updatedAt: '2026-10-19T00:00:00Z',
      }),
    );

    expect(await within(bodyRows()[0]).findByText('On hold')).toBeInTheDocument();
    expect(within(bodyRows()[1]).getByText('In progress')).toBeInTheDocument();
    expect(requests).toHaveLength(before);
  });

  it('refetches on DashboardChanged, adding and removing rows', async () => {
    serve(breachedRows(2));
    const { emit } = renderList();
    await screen.findByRole('link', { name: 'INC-3001' });

    serve(breachedRows(3).slice(1));
    act(() => emit('DashboardChanged', {}));

    expect(await screen.findByRole('link', { name: 'INC-3003' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'INC-3001' })).not.toBeInTheDocument();
  });

  it('keeps the last rows when a refetch fails', async () => {
    serve(breachedRows(2));
    const { emit } = renderList();
    await screen.findByRole('table');

    fail();
    act(() => emit('DashboardChanged', {}));

    expect(
      await screen.findByText("Couldn't refresh SLA breaches. Showing the last rows."),
    ).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(2);
  });
});
