import { Autocomplete, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { StatusBadge } from '@/shared/StatusBadge';
import { useDuplicateCandidates, type DuplicateCandidate } from './useDuplicateCandidates';

interface DuplicateTargetFieldProps {
  applicationId: string | undefined;
  /** The incident being closed: never offered as its own duplicate. */
  excludeId: string | undefined;
  /** Id of the chosen incident, or `''`. */
  onChange: (incidentId: string) => void;
  error?: string;
}

/** Searches the same application's incidents by title or by exact INC number. */
export function DuplicateTargetField({ applicationId, excludeId, onChange, error }: DuplicateTargetFieldProps) {
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState<DuplicateCandidate | null>(null);
  const { data = [], isFetching, isError } = useDuplicateCandidates(applicationId, input, excludeId);

  return (
    <Autocomplete
      options={selected && !data.some((item) => item.id === selected.id) ? [selected, ...data] : data}
      value={selected}
      inputValue={input}
      onInputChange={(_event, value) => setInput(value)}
      onChange={(_event, value) => {
        setSelected(value);
        onChange(value?.id ?? '');
      }}
      // The server already filtered by the typed text.
      filterOptions={(options) => options}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      getOptionLabel={(option) => `${option.number ?? ''} ${option.title ?? ''}`.trim()}
      getOptionKey={(option) => option.id ?? option.number ?? ''}
      loading={isFetching}
      noOptionsText={
        isError
          ? 'The search failed. Try again.'
          : input.trim().length < 3
            ? 'Type at least 3 characters or an INC number.'
            : 'No incidents of this application match.'
      }
      renderOption={({ key, ...props }, option) => (
        <li key={key} {...props}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Typography variant="monoId" color="text.secondary">
              {option.number}
            </Typography>
            <Typography variant="body2" noWrap>
              {option.title}
            </Typography>
            {option.status && <StatusBadge status={option.status} />}
          </Stack>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Duplicate of"
          required
          error={!!error}
          helperText={error ?? 'Search incidents of the same application by title or INC number.'}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {isFetching && <CircularProgress size={16} aria-label="Searching" />}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  );
}
