import { Button, Stack, Typography } from '@mui/material';
import { useIsMutating } from '@tanstack/react-query';
import { useRef } from 'react';
import { incidentKeys } from '@/api/keys';
import { useCurrentUser } from '@/shared/hooks/useCurrentUser';
import { UserAvatar } from '@/shared/UserAvatar';
import { useAssignIncident } from './useAssignIncident';
import type { IncidentDetail } from './useIncident';

/** Current assignee and team; "Assign to me" / "Unassign" only when the server says `canAssign`. */
export function AssigneeSection({ incident }: { incident: IncidentDetail }) {
  const { assignee, assignedTeam } = incident;
  const { data: me } = useCurrentUser();
  const mutation = useAssignIncident(incident);
  // A transition in flight changes the rowVersion this request would send, so wait for it.
  const busy = useIsMutating({ mutationKey: incidentKeys.mutation(incident.number ?? '') }) > 0;
  // Synchronous guard against a double-click sending two requests.
  const inFlight = useRef(false);

  function assign(next: Parameters<typeof mutation.mutate>[0]) {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(next, { onSettled: () => (inFlight.current = false) });
  }

  const assignedToMe = !!me?.id && assignee?.id === me.id;

  return (
    <Stack spacing={1}>
      <Typography variant="caption" color="text.secondary">
        Assignee
      </Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        {assignee?.displayName ? (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <UserAvatar name={assignee.displayName} decorative />
            <Typography variant="body2">{assignee.displayName}</Typography>
          </Stack>
        ) : (
          <Typography variant="body2">Unassigned</Typography>
        )}
        <Typography variant="body2" color="text.secondary">
          {assignedTeam?.name ?? 'No team'}
        </Typography>
        {incident.canAssign && (
          <>
            {!assignedToMe && (
              <Button
                size="small"
                variant="outlined"
                disabled={!me?.id || busy}
                onClick={() =>
                  me?.id &&
                  assign({ assignee: { id: me.id, displayName: me.displayName, email: me.email } })
                }
              >
                Assign to me
              </Button>
            )}
            {assignee && (
              <Button size="small" disabled={busy} onClick={() => assign({ assignee: null })}>
                Unassign
              </Button>
            )}
          </>
        )}
      </Stack>
    </Stack>
  );
}
