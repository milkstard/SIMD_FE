import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { apiRequest } from '@/api/client';
import { theme } from '@/app/theme';
import { dashboardSummary30d } from '@/test/msw/fixtures';
import { SeverityChart } from './SeverityChart';
import { TrendChart } from './TrendChart';

// Runs in real Chromium (`npm run test:browser`): jsdom has no layout, so overflow can't be measured there.

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));

const PHONE = 375;

beforeEach(() => {
  vi.mocked(apiRequest).mockResolvedValue(dashboardSummary30d);
});

describe('dashboard charts at phone width', () => {
  it('draw both charts with 30 days without horizontal overflow', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          {/* A phone-wide column: nothing inside may be wider than it. */}
          <div style={{ width: PHONE, overflow: 'auto' }}>
            <SeverityChart />
            <TrendChart />
          </div>
        </QueryClientProvider>
      </ThemeProvider>,
    );
    const column = container.firstElementChild as HTMLElement;

    await vi.waitFor(() => expect(column.querySelectorAll('.recharts-wrapper')).toHaveLength(2), {
      timeout: 10_000,
    });
    await vi.waitFor(() => {
      expect(column.scrollWidth).toBeLessThanOrEqual(column.clientWidth);
      const edge = column.getBoundingClientRect().right;
      for (const chart of column.querySelectorAll('.recharts-wrapper'))
        expect(chart.getBoundingClientRect().right).toBeLessThanOrEqual(edge);
    });
  });

  it('puts the pressed range on the brand tint', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <TrendChart />
        </QueryClientProvider>
      </ThemeProvider>,
    );
    const pressed = await screen.findByRole('button', { name: '7 days' });
    const other = screen.getByRole('button', { name: '30 days' });

    expect(getComputedStyle(pressed).backgroundColor).toBe('rgb(227, 229, 255)'); // brandTint
    expect(getComputedStyle(other).backgroundColor).not.toBe('rgb(227, 229, 255)');
  });
});
