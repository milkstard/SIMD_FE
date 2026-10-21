import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';

type HistoryPage = components['schemas']['HistoryEntryDtoPaged'];

/** `GET /incidents/{id}/history`, newest first, cursor paged. */
export function useHistory(incidentId: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: incidentKeys.history(incidentId ?? ''),
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ limit: '25' });
      if (pageParam) params.set('cursor', pageParam);
      return apiRequest<HistoryPage>(
        `/incidents/${encodeURIComponent(incidentId ?? '')}/history?${params}`,
        {
          signal,
        },
      );
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!incidentId,
  });

  const entries = useMemo(
    () => query.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [query.data],
  );
  return { ...query, entries };
}
