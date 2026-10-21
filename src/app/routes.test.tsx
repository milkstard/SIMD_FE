import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { mockAuth } from '@/test/renderWithProviders';
import { routes } from './routes';
import { theme } from './theme';

// The /report screen loads applications, so it needs a query client and a token.
beforeEach(mockAuth);
afterEach(() => vi.restoreAllMocks());

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

// The /incidents chunk pulls in the DataGrid, whose cold import is slow.
describe('routes', { timeout: 20_000 }, () => {
  it.each([
    ['/', 'Monitor'],
    ['/incidents', 'Incidents'],
    ['/incidents/INC-1042', 'Checkout fails with 500 after payment'],
    ['/report', 'Report incident'],
    ['/admin/teams', 'Admin'],
  ])('%s renders the %s screen', async (path, heading) => {
    renderAt(path);
    expect(
      await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 10_000 }),
    ).toBeInTheDocument();
  });

  it('gives the root and every top-level route its own error boundary', () => {
    const [root] = routes;
    expect(root?.errorElement).toBeDefined();
    expect(root?.children).toHaveLength(6);
    root?.children?.forEach((child) => expect(child.errorElement).toBeDefined());
  });

  it('shows Page not found for an unknown URL', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderAt('/nope');
    expect(await screen.findByRole('alert')).toHaveTextContent('Page not found');
    vi.restoreAllMocks();
  });
});
