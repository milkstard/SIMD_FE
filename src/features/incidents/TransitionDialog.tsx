import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { applyProblemErrors } from '@/shared/problemMapping';
import { STATUS_LABELS, type IncidentStatus } from '@/types/workflow';
import { DuplicateTargetField } from './DuplicateTargetField';
import {
  CLOSE_REASON_LABELS,
  closeReasonsFor,
  createTransitionSchema,
  noteRequiredFor,
  toTransitionRequest,
  TRANSITION_DEFAULTS,
  transitionFields,
  type TransitionInput,
} from './transition.schema';
import { TRANSITION_TITLES, TRANSITION_VERBS } from './transitionLabels';
import { useIncidentBusy } from './useIncidentBusy';
import type { IncidentDetail } from './useIncident';
import { useTransitionIncident } from './useTransitionIncident';

interface TransitionDialogProps {
  incident: IncidentDetail;
  to: IncidentStatus;
  onClose: () => void;
}

/** Confirm dialog for one transition; the inputs depend on the target status and follow the API contract. */
export function TransitionDialog({ incident, to, onClose }: TransitionDialogProps) {
  const mutation = useTransitionIncident(incident);
  const busy = useIncidentBusy(incident.number);
  // The optimistic update changes `incident.status` while the dialog is still open; the dialog keeps the status it opened on.
  const [from] = useState(incident.status);
  // Synchronous guard: `mutation.isPending` is stale until the next render, so a fast double-click could send twice.
  const inFlight = useRef(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const schema = useMemo(() => createTransitionSchema(to, from), [to, from]);
  const { control, register, handleSubmit, setError, setValue, clearErrors, formState } =
    useForm<TransitionInput>({ resolver: zodResolver(schema), defaultValues: TRANSITION_DEFAULTS });

  const closeReason = useWatch({ control, name: 'closeReason' });
  const isDuplicate = to === 'Closed' && closeReason === 'Duplicate';
  const noteRequired = noteRequiredFor(to);
  const title = TRANSITION_TITLES[to];
  const confirmLabel = isDuplicate ? 'Close as duplicate' : TRANSITION_VERBS[to];

  async function submit(values: TransitionInput) {
    if (inFlight.current) return;
    inFlight.current = true;
    setFormErrors([]);
    try {
      await mutation.mutateAsync(toTransitionRequest(to, values));
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        const unmapped = applyProblemErrors(error.problem, setError, transitionFields);
        setFormErrors(unmapped);
        inFlight.current = false;
      } else {
        // The hook already rolled back and toasted.
        onClose();
      }
    }
  }

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="transition-title">
      <form onSubmit={(event) => void handleSubmit(submit)(event)} noValidate>
        <DialogTitle id="transition-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {formErrors.map((message) => (
              <Alert key={message} severity="error">
                {message}
              </Alert>
            ))}
            <Typography variant="body2">
              {incident.number} moves from {STATUS_LABELS[from ?? 'New']} to {STATUS_LABELS[to]}.
            </Typography>

            {to === 'Closed' && (
              <FormControl error={!!formState.errors.closeReason} component="fieldset" required>
                <FormLabel component="legend">Reason</FormLabel>
                <Controller
                  control={control}
                  name="closeReason"
                  render={({ field }) => (
                    <RadioGroup
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        if (event.target.value !== 'Duplicate') {
                          setValue('duplicateOfId', '');
                          clearErrors('duplicateOfId');
                        }
                      }}
                    >
                      {closeReasonsFor(from).map((reason) => (
                        <FormControlLabel
                          key={reason}
                          value={reason}
                          control={<Radio />}
                          label={CLOSE_REASON_LABELS[reason]}
                        />
                      ))}
                    </RadioGroup>
                  )}
                />
                {formState.errors.closeReason && (
                  <FormHelperText>{formState.errors.closeReason.message}</FormHelperText>
                )}
              </FormControl>
            )}

            {isDuplicate && (
              <DuplicateTargetField
                applicationId={incident.application?.id}
                excludeId={incident.id}
                error={formState.errors.duplicateOfId?.message}
                onChange={(id) => {
                  setValue('duplicateOfId', id, { shouldValidate: formState.isSubmitted });
                  if (id) clearErrors('duplicateOfId');
                }}
              />
            )}

            <TextField
              {...register('note')}
              label="Note"
              required={noteRequired}
              multiline
              minRows={3}
              error={!!formState.errors.note}
              helperText={formState.errors.note?.message ?? (noteRequired ? undefined : 'Optional')}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending || busy}>
            {confirmLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
