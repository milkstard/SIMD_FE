import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { incidentKeys } from '@/api/keys';
import { appendComment, bumpCommentCount } from '@/shared/commentCache';
import { isPublicComment } from '@/shared/commentVisibility';

type Comment = components['schemas']['CommentDto'];

interface AddCommentVariables {
  body: components['schemas']['AddCommentRequest'];
  idempotencyKey: string;
}

/**
 * `POST /incidents/{id}/comments`. Not optimistic: the list is updated from the `201`, deduped by `id`
 * against the `CommentAdded` event that follows. Allowed on closed incidents, so no status check here.
 */
export function useAddComment(incidentId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ body, idempotencyKey }: AddCommentVariables) =>
      apiRequest<Comment>(`/incidents/${encodeURIComponent(incidentId ?? '')}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(body),
      }),
    onSuccess: (comment) => {
      if (!incidentId) return;
      // Counted only when this response put it in the list; otherwise the event counts it (or already did).
      if (appendComment(queryClient, incidentId, comment) === 'added' && isPublicComment(comment)) {
        bumpCommentCount(queryClient, incidentId);
      }
      void queryClient.invalidateQueries({ queryKey: incidentKeys.history(incidentId) });
    },
  });
}
