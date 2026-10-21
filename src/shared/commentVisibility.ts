import type { components } from '@/api/generated/schema';

export type Comment = components['schemas']['CommentDto'];

const RESPONDER_ROLES = ['Responder', 'TeamLead', 'Admin'];

/** UI-only check for showing responder controls; the API stays the authority (CLAUDE.md). */
export function hasResponderRole(roles: readonly string[] | null | undefined): boolean {
  return !!roles?.some((role) => RESPONDER_ROLES.includes(role));
}

/** Public only when the API says so: a comment without `isInternal` is treated as internal (fail closed). */
export const isPublicComment = (comment: Comment) => comment.isInternal === false;

/**
 * What the Comments tab may render. Reporters never see an internal comment even if a patch or a `201`
 * delivered one into the cache (defence in depth); duplicates by `id` collapse to the first occurrence.
 */
export function visibleComments(comments: readonly Comment[], isResponder: boolean): Comment[] {
  const seen = new Set<string>();
  return comments.filter((comment) => {
    if (!isResponder && !isPublicComment(comment)) return false;
    if (!comment.id) return true;
    if (seen.has(comment.id)) return false;
    seen.add(comment.id);
    return true;
  });
}
