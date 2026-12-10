import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, FormControlLabel, Stack, Switch, TextField } from '@mui/material';
import { useCallback, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { AttachmentDropzone } from '@/shared/attachments/AttachmentDropzone';
import { ATTACHMENTS_MAX, WAIT_FOR_UPLOADS } from '@/shared/attachments/attachmentRules';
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
import { commentToast } from './commentToast';
import { useAddComment } from './useAddComment';

const NOW_PUBLIC =
  'Internal was switched off, so posting now would make this comment and any attached files public.';

/** Comment form for the Comments tab. The internal switch exists only for responder roles (UI only; the API enforces it). */
export function CommentBox({ incidentId }: { incidentId: string | undefined }) {
  const isResponder = useIsResponder();
  const showToast = useToast();
  const mutation = useAddComment(incidentId);
  const idempotencyKey = useIdempotencyKey();
  // Synchronous guard: `mutation.isPending` is stale until the next render, so a fast double-click could send twice.
  const inFlight = useRef(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  // Apart from `formErrors`, so another form error cannot replace it.
  const [publicWarning, setPublicWarning] = useState(false);
  // The dropzone owns its file list, so a posted comment clears it by remounting it.
  const [dropzoneKey, setDropzoneKey] = useState(0);
  // The "wait" message is only true while uploads run, so drop it as soon as they finish.
  const handleUploadingChange = useCallback((pending: boolean) => {
    setUploading(pending);
    if (!pending)
      setFormErrors((errors) => errors.filter((message) => message !== WAIT_FOR_UPLOADS));
  }, []);
  const { control, register, handleSubmit, setError, setValue, reset, formState } =
    useForm<CommentInput>({
      resolver: zodResolver(commentSchema),
      defaultValues: COMMENT_DEFAULTS,
    });
  const bodyField = register('body');

  async function submit(values: CommentInput) {
    if (inFlight.current || !incidentId) return;
    if (uploading) {
      setFormErrors([WAIT_FOR_UPLOADS]);
      return;
    }
    inFlight.current = true;
    setFormErrors([]);
    setPublicWarning(false);
    // A non-responder never sends `true`, whatever the form holds.
    const isInternal = isResponder && values.isInternal;
    try {
      await mutation.mutateAsync({
        body: {
          body: values.body,
          isInternal,
          ...(values.attachmentIds.length > 0 && { attachmentIds: values.attachmentIds }),
        },
        idempotencyKey: idempotencyKey.current(),
      });
      idempotencyKey.reset();
      // Only the text is cleared: a responder writing several internal notes keeps the switch where they set it.
      reset({ ...COMMENT_DEFAULTS, isInternal: values.isInternal });
      setDropzoneKey((key) => key + 1);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setFormErrors(applyProblemErrors(error.problem, setError, commentFields));
      } else {
        const { message, resetInternal } = commentToast(error, isInternal);
        showToast({
          message,
          severity: 'error',
          traceId: error instanceof ApiError ? error.problem?.traceId : null,
        });
        if (resetInternal) {
          setValue('isInternal', false);
          setPublicWarning(true);
        }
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
        {publicWarning && <Alert severity="error">{NOW_PUBLIC}</Alert>}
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
          // Read-only, not disabled, so focus stays. Anything typed now would be cleared by the reset.
          slotProps={{ input: { readOnly: mutation.isPending } }}
          minRows={3}
          error={!!formState.errors.body}
          helperText={
            formState.errors.body?.message ??
            `Up to ${COMMENT_BODY_MAX.toLocaleString('en')} characters`
          }
        />
        <Controller
          control={control}
          name="attachmentIds"
          render={({ field, fieldState }) => (
            <AttachmentDropzone
              key={dropzoneKey}
              // A file added now would be missing from the request and then cleared.
              disabled={mutation.isPending}
              onIdsChange={(ids) => {
                idempotencyKey.reset();
                field.onChange(ids);
              }}
              onPendingChange={handleUploadingChange}
              error={fieldState.error?.message}
              limitMessage={`At most ${ATTACHMENTS_MAX} files per comment.`}
            />
          )}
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
                      disabled={mutation.isPending}
                      onChange={(event) => {
                        idempotencyKey.reset();
                        if (event.target.checked) setPublicWarning(false);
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
