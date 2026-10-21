import { Chip, Link as MuiLink, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { incidentPath, isIncidentNumber } from '@/shared/incidentPath';
import { SafeHtml } from '@/shared/SafeHtml';
import type { IncidentDetail } from './useIncident';

const CLOSE_REASONS = {
  Fixed: 'Fixed',
  Duplicate: 'Duplicate',
  Invalid: 'Invalid',
  CannotReproduce: 'Cannot reproduce',
} as const;

/** Description (sanitized HTML), steps, source label, duplicate link and close reason. */
export function IncidentBody({ incident }: { incident: IncidentDetail }) {
  const { duplicateOf, closeReason, stepsToReproduce, description } = incident;

  return (
    <Stack spacing={3}>
      {(incident.source === 'Webhook' || closeReason || duplicateOf) && (
        <Stack
          direction="row"
          spacing={2}
          sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
        >
          {incident.source === 'Webhook' && (
            <Chip size="small" variant="outlined" label="Created by webhook" />
          )}
          {closeReason && (
            <Typography variant="body2">Close reason: {CLOSE_REASONS[closeReason]}</Typography>
          )}
          {isIncidentNumber(duplicateOf?.number) && (
            <Typography variant="body2">
              Duplicate of{' '}
              <MuiLink component={Link} to={incidentPath(duplicateOf.number)}>
                {duplicateOf.number}
              </MuiLink>
            </Typography>
          )}
        </Stack>
      )}
      <Stack spacing={1} component="section" aria-label="Description">
        <Typography variant="heading" component="h2">
          Description
        </Typography>
        {description ? (
          <SafeHtml html={description} />
        ) : (
          <Typography color="text.secondary">No description.</Typography>
        )}
      </Stack>
      {stepsToReproduce && (
        <Stack spacing={1} component="section" aria-label="Steps to reproduce">
          <Typography variant="heading" component="h2">
            Steps to reproduce
          </Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {stepsToReproduce}
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}
