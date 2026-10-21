import { z } from 'zod';
import type { components } from '@/api/generated/schema';
import type { IncidentStatus } from '@/types/workflow';

type CloseReason = components['schemas']['CloseReason'];
type TransitionRequest = components['schemas']['TransitionRequest'];

export const CLOSE_REASONS: readonly CloseReason[] = ['Fixed', 'Duplicate', 'Invalid', 'CannotReproduce'];

export const CLOSE_REASON_LABELS: Record<CloseReason, string> = {
  Fixed: 'Fixed',
  Duplicate: 'Duplicate',
  Invalid: 'Invalid',
  CannotReproduce: 'Cannot reproduce',
};

/** Field names the 422 `errors` object may refer to (API-CONTRACT §4 TransitionRequest). */
export const transitionFields = ['note', 'closeReason', 'duplicateOfId'] as const;

/** `note` is required by the API for these targets, optional otherwise. */
export const noteRequiredFor = (to: IncidentStatus) => to === 'Resolved' || to === 'Reopened';

/** The server only accepts Duplicate / Invalid when closing a New incident, so only those are offered. */
export function closeReasonsFor(from: IncidentStatus | undefined): readonly CloseReason[] {
  return from === 'New' ? ['Duplicate', 'Invalid'] : CLOSE_REASONS;
}

export interface TransitionInput {
  note: string;
  closeReason: string;
  duplicateOfId: string;
}

export const TRANSITION_DEFAULTS: TransitionInput = { note: '', closeReason: '', duplicateOfId: '' };

/** Validation depends on the target status and the status it leaves, so the schema is built per dialog. */
export function createTransitionSchema(to: IncidentStatus, from: IncidentStatus | undefined) {
  const reasons = closeReasonsFor(from);
  return z
    .object({
      note: z.string(),
      closeReason: z.string(),
      duplicateOfId: z.string(),
    })
    .superRefine((values, ctx) => {
      if (noteRequiredFor(to) && values.note.trim() === '') {
        ctx.addIssue({ code: 'custom', path: ['note'], message: 'Add a note.' });
      }
      if (to !== 'Closed') return;
      if (!reasons.some((reason) => reason === values.closeReason)) {
        ctx.addIssue({ code: 'custom', path: ['closeReason'], message: 'Choose a reason.' });
      } else if (values.closeReason === 'Duplicate' && values.duplicateOfId === '') {
        ctx.addIssue({ code: 'custom', path: ['duplicateOfId'], message: 'Choose the incident this duplicates.' });
      }
    });
}

/** Sends only what the target status uses. */
export function toTransitionRequest(to: IncidentStatus, values: TransitionInput): TransitionRequest {
  const note = values.note.trim();
  const request: TransitionRequest = { to };
  if (note) request.note = note;
  const reason = CLOSE_REASONS.find((candidate) => candidate === values.closeReason);
  if (to === 'Closed' && reason) {
    request.closeReason = reason;
    if (reason === 'Duplicate') request.duplicateOfId = values.duplicateOfId;
  }
  return request;
}
