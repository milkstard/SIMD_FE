import '@testing-library/jest-dom/vitest';
import { useIncidentFilterStore } from '@/features/incidents/incidentFilterStore';
import { useAnnouncerStore } from '@/shared/announcer/announcerStore';
import { useToastStore } from '@/shared/toast/toastStore';
import { server } from './msw/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  useToastStore.getState().close();
  useAnnouncerStore.getState().reset();
  useIncidentFilterStore.setState({ filters: {}, activeViewId: null, resetKey: 0 });
  // Report drafts must not leak between tests (some test files run in the node environment).
  if (typeof window !== 'undefined') window.localStorage.clear();
});
afterAll(() => server.close());
