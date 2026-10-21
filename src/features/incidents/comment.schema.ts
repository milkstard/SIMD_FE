import { z } from 'zod';

export const COMMENT_BODY_MAX = 10_000;

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a comment before posting.')
    .max(
      COMMENT_BODY_MAX,
      `Comments are limited to ${COMMENT_BODY_MAX.toLocaleString('en')} characters.`,
    ),
  isInternal: z.boolean(),
});

export type CommentInput = z.infer<typeof commentSchema>;

export const COMMENT_DEFAULTS: CommentInput = { body: '', isInternal: false };
export const commentFields = ['body', 'isInternal'] as const;
