import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';

type CommentPage = components['schemas']['CommentDtoPaged'];

/** `GET /incidents/{id}/comments`, oldest first, cursor paged. `realtime/handlers.ts` appends to this `{ pages }` cache. */
export function useComments(incidentId: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: incidentKeys.comments(incidentId ?? ''),
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ limit: '25' });
      if (pageParam) params.set('cursor', pageParam);
      return apiRequest<CommentPage>(
        `/incidents/${encodeURIComponent(incidentId ?? '')}/comments?${params}`,
        {
          signal,
        },
      );
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!incidentId,
  });

  const comments = useMemo(
    () => query.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [query.data],
  );
  return { ...query, comments };
}
