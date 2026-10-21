import type { IncidentStatus } from '@/types/workflow';

/** Buttons say the transition, never "Submit" or "OK" (frontend skill §7). */
export const TRANSITION_VERBS: Record<IncidentStatus, string> = {
  New: 'Move to New',
  Triaged: 'Triage',
  InProgress: 'Start work',
  OnHold: 'Put on hold',
  Resolved: 'Resolve',
  Reopened: 'Reopen',
  Closed: 'Close',
};
