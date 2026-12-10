export const meKeys = {
  all: ['me'] as const,
  current: () => [...meKeys.all, 'current'] as const,
};

export const incidentKeys = {
  all: ['incidents'] as const,
  lists: () => [...incidentKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...incidentKeys.lists(), filters] as const,
  // Under lists(): `IncidentUpdated` patches its rows and `IncidentCreated` refetches it.
  slaBreaches: () => [...incidentKeys.lists(), 'sla-breaches'] as const,
  details: () => [...incidentKeys.all, 'detail'] as const,
  detail: (number: string) => [...incidentKeys.details(), number] as const,
  comments: (incidentId: string) => [...incidentKeys.all, 'comments', incidentId] as const,
  history: (incidentId: string) => [...incidentKeys.all, 'history', incidentId] as const,
  // Outside lists(): the report form hints are not a list the realtime handlers should patch.
  similar: (applicationId: string, title: string) =>
    [...incidentKeys.all, 'similar', { applicationId, title }] as const,
  // Mutations on one incident (transition, assignment) share this key so the screen can tell one is running.
  mutation: (number: string) => [...incidentKeys.all, 'mutation', number] as const,
  // Also outside lists(): the duplicate-target search of the Close dialog.
  duplicateCandidates: (applicationId: string, text: string) =>
    [...incidentKeys.all, 'duplicate-candidates', { applicationId, text }] as const,
};

export const applicationKeys = {
  all: ['applications'] as const,
  lists: () => [...applicationKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...applicationKeys.lists(), filters] as const,
};

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summaries: () => [...dashboardKeys.all, 'summary'] as const,
  summary: (range: string) => [...dashboardKeys.summaries(), range] as const,
  appStatus: () => [...dashboardKeys.all, 'app-status'] as const,
};

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (filters: { unreadOnly: boolean }) => [...notificationKeys.lists(), filters] as const,
};
