import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { dashboardKeys } from '@/api/keys';
import { mockAuth } from '@/test/renderWithProviders';
import { useDashboardSummary } from './useDashboardSummary';

describe('useDashboardSummary', () => {
  beforeEach(mockAuth);
  afterEach(() => vi.restoreAllMocks());

  it('requests the 30-day range and caches it under its own key', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDashboardSummary('30d'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // The mock echoes the requested range, so this proves what was sent.
    expect(result.current.data?.range).toBe('30d');
    expect(queryClient.getQueryData(dashboardKeys.summary('30d'))).toBe(result.current.data);
    expect(queryClient.getQueryData(dashboardKeys.summary('7d'))).toBeUndefined();
  });
});
