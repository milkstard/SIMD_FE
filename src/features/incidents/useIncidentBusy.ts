import { useIsMutating } from '@tanstack/react-query';
import { incidentKeys } from '@/api/keys';

/**
 * True while a transition or an assignment of this incident is in flight. Both send the incident's `rowVersion`,
 * so a second write started meanwhile would carry a stale one and get a 409.
 */
export function useIncidentBusy(number: string | null | undefined): boolean {
  return useIsMutating({ mutationKey: incidentKeys.mutation(number ?? '') }) > 0;
}
