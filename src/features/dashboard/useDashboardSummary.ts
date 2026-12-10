import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { dashboardKeys } from '@/api/keys';

export type DashboardSummary = components['schemas']['DashboardSummaryDto'];
export type DashboardRange = '7d' | '30d';

/**
 * `GET /dashboard/summary`: pre-aggregated figures. `DashboardChanged` invalidates it; the offline
 * 30 s fallback refetches it, so there is no polling here.
 */
export function useDashboardSummary(range: DashboardRange) {
  return useQuery({
    queryKey: dashboardKeys.summary(range),
    queryFn: () => apiRequest<DashboardSummary>(`/dashboard/summary?range=${range}`),
  });
}
