import { Chip, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { SeverityChip } from '@/shared/SeverityChip';
import { StatusBadge } from '@/shared/StatusBadge';
import { TimeAgo } from '@/shared/TimeAgo';
import { UserAvatar } from '@/shared/UserAvatar';
import { AssigneeSection } from './AssigneeSection';
import { StatusActions } from './StatusActions';
import type { IncidentDetail } from './useIncident';

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" component="div">
        {children}
      </Typography>
    </Stack>
  );
}

function Person({ name }: { name?: string | null }) {
  if (!name) return null;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <UserAvatar name={name} decorative />
      <span>{name}</span>
    </Stack>
  );
}

/** INC number, title, badges, the status actions, assignee and the read-only people / dates. */
export function IncidentHeader({ incident }: { incident: IncidentDetail }) {
  const { reporter } = incident;

  return (
    <Stack spacing={3} component="header">
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <Typography variant="monoId" color="text.secondary">
          {incident.number}
        </Typography>
        {incident.status && <StatusBadge status={incident.status} />}
        {incident.severity && <SeverityChip severity={incident.severity} />}
        {incident.priority && (
          <Chip size="small" variant="outlined" label={`Priority ${incident.priority}`} />
        )}
      </Stack>
      <Typography variant="titlePage" component="h1">
        {incident.title}
      </Typography>
      <StatusActions incident={incident} />
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 4 }}>
        <Meta label="Application">
          {incident.application?.name ?? '—'}
          {incident.environment ? ` · ${incident.environment}` : ''}
        </Meta>
        <Meta label="Reporter">
          {reporter?.displayName ? <Person name={reporter.displayName} /> : '—'}
        </Meta>
        <AssigneeSection incident={incident} />
        <Meta label="Created">
          <TimeAgo value={incident.createdAt} />
        </Meta>
        <Meta label="Updated">
          <TimeAgo value={incident.updatedAt} />
        </Meta>
      </Stack>
    </Stack>
  );
}
