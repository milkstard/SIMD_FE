import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { incidentKeys } from '@/api/keys';
import type { Toast } from '@/shared/toast/toastStore';

interface MutationErrorContext {
  number: string | undefined;
  queryClient: QueryClient;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  /** The transition dialog maps 422 onto its fields, so the toast is skipped there. */
  quiet422?: boolean;
}

/** Fixed copy per status: server text is never shown (CLAUDE.md: 409 and 403 roll back, toast and refetch). */
export function handleIncidentMutationError(
  error: unknown,
  { number, queryClient, showToast, quiet422 }: MutationErrorContext,
) {
  const refetch = () => {
    if (number) void queryClient.invalidateQueries({ queryKey: incidentKeys.detail(number) });
  };
  const status = error instanceof ApiError ? error.status : null;

  if (status === 409) {
    showToast({ message: 'Updated by someone else. The incident was refreshed.', severity: 'warning' });
    refetch();
  } else if (status === 403) {
    showToast({ message: 'You cannot make this change.', severity: 'error' });
    refetch();
  } else if (status === 422) {
    if (!quiet422) showToast({ message: 'The change was rejected. Check it and try again.', severity: 'error' });
  } else if (status === 429) {
    showToast({ message: 'Too many requests. Wait a moment and try again.', severity: 'warning' });
  } else if (status === 500) {
    showToast({
      message: 'Something went wrong on our side. Quote the trace ID if you contact support.',
      severity: 'error',
      traceId: error instanceof ApiError ? error.problem?.traceId : null,
    });
  } else {
    showToast({ message: 'The change could not be saved. Try again.', severity: 'error' });
  }
}
