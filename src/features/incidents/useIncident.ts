import { useQuery } from '@tanstack/react-query';
import { ApiError, apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import { isIncidentNumber } from '@/shared/incidentPath';

export type IncidentDetail = components['schemas']['IncidentDetailDto'];

/**
 * One incident by display number. `IncidentUpdated` patches this key (realtime/handlers.ts), so there is no polling and
 * no refetch on focus. `rowVersion` is the body copy of the ETag; 07_02 sends it quoted as `If-Match`.
 * A malformed number is never requested: the API answers it like an unknown one (404).
 */
export function useIncident(number: string | undefined) {
  const valid = isIncidentNumber(number);

  const query = useQuery({
    queryKey: incidentKeys.detail(number ?? ''),
    queryFn: ({ signal }) =>
      apiRequest<IncidentDetail>(`/incidents/${encodeURIComponent(number ?? '')}`, { signal }),
    enabled: valid,
    refetchOnWindowFocus: false,
  });

  const isNotFound = !valid || (query.error instanceof ApiError && query.error.status === 404);

  return { ...query, incident: query.data, rowVersion: query.data?.rowVersion ?? null, isNotFound };
}
