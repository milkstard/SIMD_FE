import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, FormControlLabel, Stack, Switch, TextField } from '@mui/material';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { useIdempotencyKey } from '@/shared/hooks/useIdempotencyKey';
import { useIsResponder } from '@/shared/hooks/useIsResponder';
import { applyProblemErrors } from '@/shared/problemMapping';
import { useToast } from '@/shared/toast/useToast';
import {
  COMMENT_BODY_MAX,
  COMMENT_DEFAULTS,
  commentFields,
  commentSchema,
  type CommentInput,
} from './comment.schema';
import { useAddComment } from './useAddComment';

/** Fixed copy per status; server text is never shown. */
function toastFor(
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

/** Comment form for the Comments tab. The internal switch exists only for responder roles (UI only; the API enforces it). */
export function CommentBox({ incidentId }: { incidentId: string | undefined }) {
  const isResponder = useIsResponder();
  const showToast = useToast();
  const mutation = useAddComment(incidentId);
  const idempotencyKey = useIdempotencyKey();
  // Synchronous guard: `mutation.isPending` is stale until the next render, so a fast double-click could send twice.
  const inFlight = useRef(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const { control, register, handleSubmit, setError, setValue, reset, formState } =
    useForm<CommentInput>({
      resolver: zodResolver(commentSchema),
      defaultValues: COMMENT_DEFAULTS,
    });
  const bodyField = register('body');

  async function submit(values: CommentInput) {
    if (inFlight.current || !incidentId) return;
    inFlight.current = true;
    setFormErrors([]);
    // A non-responder never sends `true`, whatever the form holds.
    const isInternal = isResponder && values.isInternal;
    try {
      await mutation.mutateAsync({
        body: { body: values.body, isInternal },
        idempotencyKey: idempotencyKey.current(),
      });
      idempotencyKey.reset();
      // Only the text is cleared: a responder writing several internal notes keeps the switch where they set it.
      reset({ body: '', isInternal: values.isInternal });
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setFormErrors(applyProblemErrors(error.problem, setError, commentFields));
      } else {
        const { message, resetInternal } = toastFor(error, isInternal);
        showToast({
          message,
          severity: 'error',
          traceId: error instanceof ApiError ? error.problem?.traceId : null,
        });
        if (resetInternal) setValue('isInternal', false);
      }
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(submit)(event)}
      noValidate
      aria-label="Add a comment"
    >
      <Stack spacing={2}>
        {formErrors.map((message) => (
          <Alert key={message} severity="error">
            {message}
          </Alert>
        ))}
        <TextField
          {...bodyField}
          // A new body is a new attempt, so it gets a new idempotency key.
          onChange={(event) => {
            idempotencyKey.reset();
            void bodyField.onChange(event);
          }}
          label="Add a comment"
          multiline
          minRows={3}
          error={!!formState.errors.body}
          helperText={
            formState.errors.body?.message ??
            `Up to ${COMMENT_BODY_MAX.toLocaleString('en')} characters`
          }
        />
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          {isResponder ? (
            <Controller
              control={control}
              name="isInternal"
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Switch
                      checked={field.value}
                      onChange={(event) => {
                        idempotencyKey.reset();
                        field.onChange(event.target.checked);
                      }}
                    />
                  }
                  label="Internal comment (responders only)"
                />
              )}
            />
          ) : (
            <span />
          )}
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            Post comment
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}
