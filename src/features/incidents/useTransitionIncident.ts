import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import { useToast } from '@/shared/toast/useToast';
import {
  ifMatchFor,
  patchIncident,
  restoreIncident,
  settleIncident,
  snapshotIncident,
  type CacheSnapshot,
} from './incidentCache';
import { handleIncidentMutationError } from './incidentMutationError';

type IncidentDetail = components['schemas']['IncidentDetailDto'];
export type TransitionRequest = components['schemas']['TransitionRequest'];

/**
 * `POST /incidents/{id}/transitions` with `If-Match`. Optimistic: the status changes and the action buttons go away
 * (an empty `allowedTransitions`, never guessed from the workflow mirror) until the server's detail replaces them.
 */
export function useTransitionIncident(incident: IncidentDetail) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const number = incident.number ?? '';

  return useMutation<IncidentDetail, unknown, TransitionRequest, CacheSnapshot>({
    mutationKey: incidentKeys.mutation(number),
    mutationFn: (body) =>
      apiRequest<IncidentDetail>(`/incidents/${encodeURIComponent(incident.id ?? '')}/transitions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'If-Match': ifMatchFor(queryClient, incident) },
        body: JSON.stringify(body),
      }),
    onMutate: async (body) => {
      const snapshot = await snapshotIncident(queryClient, number);
      patchIncident(queryClient, incident, { status: body.to, allowedTransitions: [] });
      return snapshot;
    },
    onError: (error, _body, snapshot) => {
      restoreIncident(queryClient, number, snapshot);
      handleIncidentMutationError(error, { number, queryClient, showToast, quiet422: true });
    },
    onSuccess: (server) => settleIncident(queryClient, server),
  });
}
