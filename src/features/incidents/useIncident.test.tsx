import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { incidentKeys } from '@/api/keys';
import { incidentDetail } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { mockAuth } from '@/test/renderWithProviders';
import { useIncident } from './useIncident';

function setup(number: string | undefined) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, ...renderHook(() => useIncident(number), { wrapper }) };
}

beforeEach(() => mockAuth());
afterEach(() => vi.restoreAllMocks());

describe('useIncident', () => {
  it('loads the detail and exposes its rowVersion', async () => {
    const { result, queryClient } = setup('INC-1042');
    await waitFor(() => expect(result.current.incident).toBeDefined());
    expect(result.current.incident?.number).toBe('INC-1042');
    expect(result.current.rowVersion).toBe(incidentDetail.rowVersion);
    expect(queryClient.getQueryData(incidentKeys.detail('INC-1042'))).toBeDefined();
  });

  it('reports 404 as not found', async () => {
    const { result } = setup('INC-9999');
    await waitFor(() => expect(result.current.isNotFound).toBe(true));
    expect(result.current.incident).toBeUndefined();
  });

  it('reports 500 as an error, not as not found, and refetches', async () => {
    server.use(
      http.get('*/incidents/INC-1042', () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );
    const { result } = setup('INC-1042');
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isNotFound).toBe(false);

    await result.current.refetch();
    await waitFor(() => expect(result.current.incident?.number).toBe('INC-1042'));
  });

  it('does not request a malformed number', () => {
    const { result } = setup('../etc');
    expect(result.current.isNotFound).toBe(true);
    expect(result.current.fetchStatus).toBe('idle');
  });
});
