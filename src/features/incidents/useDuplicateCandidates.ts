import { useQuery } from '@tanstack/react-query';
import { ApiError, apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { isIncidentNumber } from '@/shared/incidentPath';

export type DuplicateCandidate = components['schemas']['IncidentSummaryDto'];
type IncidentPage = components['schemas']['IncidentSummaryDtoPaged'];

const DEBOUNCE_MS = 400;
const MIN_TEXT_LENGTH = 3;
const MAX_TEXT_LENGTH = 200;
const LIMIT = 10;

/**
 * Incidents of the same application that this one could duplicate. Text matches title / description (`q`);
 * an exact `INC-` number is looked up directly (the list search does not match numbers) and kept only if it
 * belongs to the same application. The incident itself is never offered.
 */
export function useDuplicateCandidates(applicationId: string | undefined, text: string, excludeId: string | undefined) {
  const debounced = useDebouncedValue(text.trim().slice(0, MAX_TEXT_LENGTH), DEBOUNCE_MS);
  const isNumber = isIncidentNumber(debounced.toUpperCase());

  return useQuery({
    queryKey: incidentKeys.duplicateCandidates(applicationId ?? '', debounced),
    queryFn: async ({ signal }) => {
      const found = new Map<string, DuplicateCandidate>();

      if (debounced.length >= MIN_TEXT_LENGTH) {
        const params = new URLSearchParams({ applicationId: applicationId ?? '', q: debounced, limit: String(LIMIT) });
        const page = await apiRequest<IncidentPage>(`/incidents?${params}`, { signal });
        for (const item of page.items ?? []) if (item.id) found.set(item.id, item);
      }

      if (isNumber) {
        try {
          const byNumber = await apiRequest<DuplicateCandidate>(
            `/incidents/${encodeURIComponent(debounced.toUpperCase())}`,
            { signal },
          );
          if (byNumber.id && byNumber.application?.id === applicationId) found.set(byNumber.id, byNumber);
        } catch (error) {
          if (!(error instanceof ApiError && error.status === 404)) throw error;
        }
      }

      return [...found.values()].filter((item) => isIncidentNumber(item.number));
    },
    enabled: !!applicationId && debounced.length >= MIN_TEXT_LENGTH,
    staleTime: 30_000,
    // Not in the query key (and not in `queryFn`): the cache is shared by every incident of the application.
    select: (items) => items.filter((item) => item.id !== excludeId),
  });
}
