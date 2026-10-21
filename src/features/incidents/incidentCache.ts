import type { QueryClient } from '@tanstack/react-query';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';

type IncidentDetail = components['schemas']['IncidentDetailDto'];
type IncidentSummary = components['schemas']['IncidentSummaryDto'];
type PagedItems = { items?: IncidentSummary[] | null };

/** Fields a mutation changes optimistically; `allowedTransitions` only exists on the detail. */
export type IncidentPatch = Partial<
  Pick<IncidentDetail, 'status' | 'assignee' | 'assignedTeam' | 'updatedAt' | 'rowVersion' | 'allowedTransitions'>
>;

export interface CacheSnapshot {
  detail: IncidentDetail | undefined;
  lists: [readonly unknown[], unknown][];
}

function patchPage(page: PagedItems, id: string | undefined, patch: Partial<IncidentSummary>): PagedItems {
  return { ...page, items: page.items?.map((item) => (item.id === id ? { ...item, ...patch } : item)) };
}

/** Patches one row inside a cached list, which is either a single page or infinite-query pages. */
function patchList(data: unknown, id: string | undefined, patch: Partial<IncidentSummary>): unknown {
  if (data && typeof data === 'object' && 'pages' in data && Array.isArray(data.pages)) {
    return { ...data, pages: (data.pages as PagedItems[]).map((page) => patchPage(page, id, patch)) };
  }
  return data && typeof data === 'object' ? patchPage(data as PagedItems, id, patch) : data;
}

/** Cached detail of `incident`, falling back to the object the screen holds. */
export function cachedDetail(queryClient: QueryClient, incident: IncidentDetail): IncidentDetail {
  const cached = incident.number
    ? queryClient.getQueryData<IncidentDetail>(incidentKeys.detail(incident.number))
    : undefined;
  return cached ?? incident;
}

/** Stops in-flight refetches (they would overwrite the optimistic value) and keeps what is cached to roll back to. */
export async function snapshotIncident(queryClient: QueryClient, number: string): Promise<CacheSnapshot> {
  await queryClient.cancelQueries({ queryKey: incidentKeys.detail(number) });
  await queryClient.cancelQueries({ queryKey: incidentKeys.lists() });
  return {
    detail: queryClient.getQueryData<IncidentDetail>(incidentKeys.detail(number)),
    lists: queryClient.getQueriesData({ queryKey: incidentKeys.lists() }),
  };
}

/** Applies `patch` to the cached detail and to its row in every cached list. */
export function patchIncident(queryClient: QueryClient, incident: IncidentDetail, patch: IncidentPatch) {
  const summaryPatch: IncidentPatch = { ...patch };
  delete summaryPatch.allowedTransitions; // detail only
  if (incident.number) {
    queryClient.setQueryData<IncidentDetail>(incidentKeys.detail(incident.number), (cached) =>
      cached ? { ...cached, ...patch } : cached,
    );
  }
  queryClient.setQueriesData({ queryKey: incidentKeys.lists() }, (cached) =>
    cached ? patchList(cached, incident.id, summaryPatch) : cached,
  );
}

export function restoreIncident(queryClient: QueryClient, number: string, snapshot: CacheSnapshot | undefined) {
  if (!snapshot) return;
  if (snapshot.detail) queryClient.setQueryData(incidentKeys.detail(number), snapshot.detail);
  for (const [key, data] of snapshot.lists) queryClient.setQueryData(key, data);
}

/** Replaces the optimistic value with the server's `IncidentDetail` (new `rowVersion`, fresh `allowedTransitions`). */
export function settleIncident(queryClient: QueryClient, server: IncidentDetail) {
  if (server.number) queryClient.setQueryData(incidentKeys.detail(server.number), server);
  queryClient.setQueriesData({ queryKey: incidentKeys.lists() }, (cached) =>
    cached
      ? patchList(cached, server.id, {
          status: server.status,
          assignee: server.assignee,
          assignedTeam: server.assignedTeam,
          updatedAt: server.updatedAt,
          rowVersion: server.rowVersion,
          isSlaBreached: server.isSlaBreached,
        })
      : cached,
  );
}

/**
 * `If-Match` value: the ETag is the quoted `rowVersion`. Read from the cache so it is never staler than the screen.
 * Without a `rowVersion` there is nothing to compare against, so the write fails here instead of sending `""`.
 */
export function ifMatchFor(queryClient: QueryClient, incident: IncidentDetail): string {
  const { rowVersion } = cachedDetail(queryClient, incident);
  if (!rowVersion) throw new Error('The incident has no rowVersion to send as If-Match.');
  return `"${rowVersion}"`;
}
