import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';

export type BreachedIncident = components['schemas']['IncidentSummaryDto'];
type IncidentPage = components['schemas']['IncidentSummaryDtoPaged'];

/** Every status but Resolved and Closed (contract §5: what "open" means). */
const OPEN_STATUSES = ['New', 'Triaged', 'InProgress', 'OnHold', 'Reopened'] as const;

/**
 * Breached open incidents, most severe first, cursor paged. The server decides what is breached and open.
 * The cache keeps the `{ pages }` shape that `realtime/handlers.ts` patches; the offline fallback owns polling.
 */
export function useSlaBreaches() {
  const query = useInfiniteQuery({
    queryKey: incidentKeys.slaBreaches(),
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ slaBreached: 'true', sort: 'severity', limit: '25' });
      for (const status of OPEN_STATUSES) params.append('status', status);
      if (pageParam) params.set('cursor', pageParam);
      return apiRequest<IncidentPage>(`/incidents?${params}`, { signal });
    },
    initialPageParam: null as string | null,
    // `null` = last page: undefined stops further fetching.
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const rows = useMemo(
    () => query.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [query.data],
  );

  /**
   * Loads the next page. A refetch (live event, offline tick) cancels a next-page request in flight and the
   * page would be silently lost, so it is asked for again. The attempts are capped for a constant event stream.
   */
  const loadMore = async () => {
    const wanted = (query.data?.pages.length ?? 0) + 1;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      // Resolves with the refetch's result when one took over.
      const result = await query.fetchNextPage();
      if (result.isError || !result.hasNextPage || (result.data?.pages.length ?? 0) >= wanted)
        return;
    }
  };

  return { ...query, rows, loadMore };
}
