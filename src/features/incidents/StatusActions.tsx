import { Button, Stack } from '@mui/material';
import { useState } from 'react';
import type { IncidentStatus } from '@/types/workflow';
import { TransitionDialog } from './TransitionDialog';
import { TRANSITION_VERBS } from './transitionLabels';
import { useIncidentBusy } from './useIncidentBusy';
import type { IncidentDetail } from './useIncident';

/** One button per transition the server offers for this user (`allowedTransitions`); nothing when the list is empty. */
export function StatusActions({ incident }: { incident: IncidentDetail }) {
  const [target, setTarget] = useState<IncidentStatus | null>(null);
  const transitions = incident.allowedTransitions ?? [];
  // An assignment in flight changes the rowVersion a transition would send.
  const busy = useIncidentBusy(incident.number);

  if (transitions.length === 0 && target === null) return null;

  return (
    <>
      <Stack direction="row" role="group" aria-label="Status actions" sx={{ flexWrap: 'wrap', gap: 2 }}>
        {transitions.map((to, index) => (
          <Button
            key={to}
            variant={index === 0 ? 'contained' : 'outlined'}
            disabled={busy}
            onClick={() => setTarget(to)}
          >
            {TRANSITION_VERBS[to]}
          </Button>
        ))}
      </Stack>
      {target && <TransitionDialog incident={incident} to={target} onClose={() => setTarget(null)} />}
    </>
  );
}
