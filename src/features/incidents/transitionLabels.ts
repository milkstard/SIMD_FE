import type { IncidentStatus } from '@/types/workflow';

/** Dialog titles read as a question; the button verbs do not fit after "this incident". */
export const TRANSITION_TITLES: Record<IncidentStatus, string> = {
  New: 'Move this incident to New?',
  Triaged: 'Triage this incident?',
  InProgress: 'Start work on this incident?',
  OnHold: 'Put this incident on hold?',
  Resolved: 'Resolve this incident?',
  Reopened: 'Reopen this incident?',
  Closed: 'Close this incident?',
};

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
