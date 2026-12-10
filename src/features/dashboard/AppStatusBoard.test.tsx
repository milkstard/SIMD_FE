import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { dashboardKeys } from '@/api/keys';
import { theme } from '@/app/theme';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import { AppStatusBoard } from './AppStatusBoard';

const APP_STATUS = '*/dashboard/app-status';
const failAppStatus = () =>
  server.use(http.get(APP_STATUS, () => new HttpResponse(null, { status: 500 })));

function renderBoard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <AppStatusBoard />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return queryClient;
}

const board = () => screen.getByRole('region', { name: 'Application status' });

describe('AppStatusBoard', () => {
  beforeEach(mockAuth);
  afterEach(() => vi.restoreAllMocks());

  it('shows a tile per application in server order with name, code, status and open count', async () => {
    renderBoard();
    const tiles = await screen.findAllByRole('group');

    const expected = [
      ['Checkout', 'CHECKOUT', 'Outage', '30 open'],
      ['Catalog', 'CATALOG', 'Degraded', '12 open'],
      ['Search', 'SEARCH', 'Operational', 'No open incidents'],
    ];
    expect(tiles).toHaveLength(expected.length);
    expected.forEach((texts, index) => {
      const tile = tiles[index];
      for (const text of texts) expect(within(tile).getByText(text)).toBeInTheDocument();
    });
  });

  it('shows skeletons while loading', () => {
    server.use(http.get(APP_STATUS, () => delay('infinite')));
    renderBoard();

    expect(board()).toHaveAttribute('aria-busy', 'true');
    expect(board().querySelectorAll('.MuiSkeleton-root')).toHaveLength(6);
  });

  it('says so when there are no applications', async () => {
    server.use(http.get(APP_STATUS, () => HttpResponse.json([])));
    renderBoard();

    expect(await screen.findByRole('heading', { name: 'No applications' })).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('offers a retry when there is no data', async () => {
    failAppStatus();
    renderBoard();
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load application status.");

    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('group', { name: 'Checkout' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the tiles when a refetch fails', async () => {
    const queryClient = renderBoard();
    await screen.findByRole('group', { name: 'Checkout' });

    failAppStatus();
    await act(() => queryClient.invalidateQueries({ queryKey: dashboardKeys.appStatus() }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Showing the last values.');
    expect(screen.getByRole('group', { name: 'Checkout' })).toBeInTheDocument();
  });
});
