import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { dashboardKeys } from '@/api/keys';

export type AppStatusItem = components['schemas']['AppStatusItemDto'];

/** `GET /dashboard/app-status`: derived health per application. `AppStatusChanged` patches the cache. */
export function useAppStatus() {
  return useQuery({
    queryKey: dashboardKeys.appStatus(),
    queryFn: () => apiRequest<AppStatusItem[]>('/dashboard/app-status'),
  });
}
