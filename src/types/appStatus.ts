import type { components } from '@/api/generated/schema';

export type AppStatus = components['schemas']['AppStatus'];

/** Fixed health words from the design system; never synonyms. */
export const APP_STATUS_LABELS: Record<AppStatus, string> = {
  Operational: 'Operational',
  Degraded: 'Degraded',
  Outage: 'Outage',
};
