import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Stack, Typography } from '@mui/material';
import { TimeAgo } from '@/shared/TimeAgo';
import type { IncidentDetail } from './useIncident';

/** Static SLA block: due times and the breached flag. The live countdown and thresholds belong to FE-10. */
export function IncidentSla({ incident }: { incident: IncidentDetail }) {
  return (
    <Stack spacing={1} component="section" aria-label="SLA">
      <Typography variant="heading" component="h2">
        SLA
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
        <Typography variant="body2">
          Acknowledge due: <TimeAgo value={incident.ackDueAt} />
        </Typography>
        <Typography variant="body2">
          Resolve due: <TimeAgo value={incident.resolveDueAt} />
        </Typography>
        {incident.isSlaBreached && (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'error.main' }}>
            <WarningAmberOutlined fontSize="small" aria-hidden />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              SLA breached
            </Typography>
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
