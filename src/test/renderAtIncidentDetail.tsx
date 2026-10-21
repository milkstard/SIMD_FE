import type { HubConnection } from '@microsoft/signalr';
import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { theme } from '@/app/theme';
import { SignalRContext } from '@/realtime/useSignalRConnection';
import { AnnouncerRegion } from '@/shared/announcer/AnnouncerRegion';

/** Renders `ui` at `/incidents/:number` with a query client, theme, announcer region and (optionally) a SignalR connection. */
export function renderAtIncidentDetail(
  ui: ReactElement,
  {
    number = 'INC-1042',
    connection = null,
  }: { number?: string; connection?: HubConnection | null } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const result = render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <SignalRContext.Provider value={connection}>
          <MemoryRouter initialEntries={[`/incidents/${number}`]}>
            <Routes>
              <Route path="/incidents/:number" element={ui} />
              <Route path="/incidents" element={<p>Incident list</p>} />
            </Routes>
          </MemoryRouter>
          <AnnouncerRegion />
        </SignalRContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...result, queryClient };
}
