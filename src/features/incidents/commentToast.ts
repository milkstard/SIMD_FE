import { ApiError } from '@/api/client';

/** Fixed copy per status; server text is never shown. */
export function commentToast(
  error: unknown,
  wasInternal: boolean,
): { message: string; resetInternal: boolean } {
  const status = error instanceof ApiError ? error.status : null;
  if (status === 403 && wasInternal)
    return { message: 'You cannot post internal comments.', resetInternal: true };
  if (status === 403)
    return { message: 'You cannot comment on this incident.', resetInternal: false };
  if (status === 413) return { message: 'The comment is too large to send.', resetInternal: false };
  if (status === 429)
    return { message: 'Too many requests. Wait a moment and try again.', resetInternal: false };
  return { message: 'The comment could not be posted. Try again.', resetInternal: false };
}
