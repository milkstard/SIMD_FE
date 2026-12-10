import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { dashboardKeys } from '@/api/keys';
import { appStatusItems } from '@/test/msw/fixtures';
import { mockAuth } from '@/test/renderWithProviders';
import { useAppStatus } from './useAppStatus';

describe('useAppStatus', () => {
  beforeEach(mockAuth);
  afterEach(() => vi.restoreAllMocks());

  it('loads the app status list under dashboardKeys.appStatus()', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAppStatus(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((item) => item.status)).toEqual(
      appStatusItems.map((item) => item.status),
    );
    expect(queryClient.getQueryData(dashboardKeys.appStatus())).toBe(result.current.data);
  });
});
