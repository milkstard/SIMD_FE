import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import { useToast } from '@/shared/toast/useToast';
import {
  cachedDetail,
  ifMatchFor,
  patchIncident,
  restoreIncident,
  settleIncident,
  snapshotIncident,
  type CacheSnapshot,
} from './incidentCache';
import { handleIncidentMutationError } from './incidentMutationError';

type IncidentDetail = components['schemas']['IncidentDetailDto'];
type UserRef = NonNullable<IncidentDetail['assignee']>;

export interface AssignVariables {
  /** `null` unassigns. */
  assignee: UserRef | null;
}

/**
 * `POST /incidents/{id}/assignment` with `If-Match`. The body replaces both fields, so the current team is sent
 * back to keep it.
 */
export function useAssignIncident(incident: IncidentDetail) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const number = incident.number ?? '';

  return useMutation<IncidentDetail, unknown, AssignVariables, CacheSnapshot>({
    mutationKey: incidentKeys.mutation(number),
    mutationFn: ({ assignee }) =>
      apiRequest<IncidentDetail>(`/incidents/${encodeURIComponent(incident.id ?? '')}/assignment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'If-Match': ifMatchFor(queryClient, incident) },
        body: JSON.stringify({
          assigneeId: assignee?.id ?? null,
          teamId: cachedDetail(queryClient, incident).assignedTeam?.id ?? null,
        }),
      }),
    onMutate: async ({ assignee }) => {
      const snapshot = await snapshotIncident(queryClient, number);
      patchIncident(queryClient, incident, { assignee: assignee ?? undefined });
      return snapshot;
    },
    onError: (error, _vars, snapshot) => {
      restoreIncident(queryClient, number, snapshot);
      handleIncidentMutationError(error, { number, queryClient, showToast });
    },
    onSuccess: (server) => settleIncident(queryClient, server),
  });
}
