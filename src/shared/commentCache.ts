import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import type { Comment } from './commentVisibility';

type CommentPage = components['schemas']['CommentDtoPaged'];
type IncidentSummary = components['schemas']['IncidentSummaryDto'];
type PagedItems = { items?: IncidentSummary[] | null };

const hasComment = (pages: CommentPage[], id: string) =>
  pages.some((page) => page.items?.some((item) => item.id === id));

/**
 * Narrows the `CommentAdded` payload (contract §7: `{ incidentId, comment }`). Returns null for anything else, including
 * a comment filed under a different incident than the event names.
 */
export function parseCommentAdded(
  payload: unknown,
): { incidentId: string; comment: Comment } | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const { incidentId, comment } = payload as { incidentId?: unknown; comment?: unknown };
  if (typeof incidentId !== 'string' || !incidentId) return null;
  if (typeof comment !== 'object' || comment === null) return null;
  const { id, incidentId: commentIncidentId } = comment as Comment;
  if (typeof id !== 'string' || !id) return null;
  if (commentIncidentId !== undefined && commentIncidentId !== incidentId) return null;
  return { incidentId, comment: comment as Comment };
}

export type AppendResult = 'added' | 'present' | 'skipped';

/**
 * Appends `comment` to the cached comment list of its incident.
 * - `added`: put on the last page now.
 * - `present`: already in the list (the `201` and the event both arrive), nothing to do.
 * - `skipped`: the list is not cached, or more pages are still to load (it comes with "Load more"); nothing is created.
 */
export function appendComment(
  queryClient: QueryClient,
  incidentId: string,
  comment: Comment,
): AppendResult {
  const key = incidentKeys.comments(incidentId);
  const cached = queryClient.getQueryData<InfiniteData<CommentPage, string | null>>(key);
  if (!cached || !comment.id) return 'skipped';
  if (hasComment(cached.pages, comment.id)) return 'present';

  const last = cached.pages.length - 1;
  if (last < 0 || cached.pages[last]?.nextCursor) return 'skipped';

  queryClient.setQueryData<InfiniteData<CommentPage, string | null>>(key, {
    ...cached,
    pages: cached.pages.map((page, index) =>
      index === last ? { ...page, items: [...(page.items ?? []), comment] } : page,
    ),
  });
  return 'added';
}

function bumpPage(page: PagedItems, incidentId: string): PagedItems {
  return {
    ...page,
    items: page.items?.map((item) =>
      item.id === incidentId ? { ...item, commentCount: (item.commentCount ?? 0) + 1 } : item,
    ),
  };
}

/** Adds one to `commentCount` in the cached detail and in the cached list rows of the incident (public comments only). */
export function bumpCommentCount(queryClient: QueryClient, incidentId: string) {
  queryClient.setQueriesData({ queryKey: incidentKeys.details() }, (cached) => {
    const detail = cached as IncidentSummary | undefined;
    return detail?.id === incidentId
      ? { ...detail, commentCount: (detail.commentCount ?? 0) + 1 }
      : cached;
  });
  queryClient.setQueriesData({ queryKey: incidentKeys.lists() }, (cached) => {
    if (!cached || typeof cached !== 'object') return cached;
    if ('pages' in cached && Array.isArray(cached.pages)) {
      return {
        ...cached,
        pages: (cached.pages as PagedItems[]).map((page) => bumpPage(page, incidentId)),
      };
    }
    return bumpPage(cached as PagedItems, incidentId);
  });
}
