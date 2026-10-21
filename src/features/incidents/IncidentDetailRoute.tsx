import { Alert, Button, Divider, Link as MuiLink, Skeleton, Stack } from '@mui/material';
import { Link, useParams } from 'react-router-dom';
import { useWatchIncident } from '@/realtime';
import { EmptyState } from '@/shared/EmptyState';
import { IncidentBody } from './IncidentBody';
import { IncidentHeader } from './IncidentHeader';
import { IncidentSla } from './IncidentSla';
import { IncidentTabs } from './IncidentTabs';
import { useAnnounceCriticalArrival } from './useAnnounceCriticalArrival';
import { useIncident } from './useIncident';

function IncidentDetailSkeleton() {
  return (
    <Stack spacing={3} role="status" aria-busy="true" aria-label="Loading incident">
      <Skeleton width={120} />
      <Skeleton width="60%" height={40} />
      <Skeleton variant="rounded" height={64} />
      <Skeleton variant="rounded" height={160} />
    </Stack>
  );
}

function IncidentDetailBody({ number }: { number: string | undefined }) {
  const { incident, isPending, isError, isNotFound, isFetching, refetch } = useIncident(number);

  // Watch only once loaded; the hook unwatches on unmount.
  useWatchIncident(incident?.id);
  useAnnounceCriticalArrival(incident);

  if (isNotFound) {
    return (
      <EmptyState
        title="Incident not found"
        description="It may not exist, or it belongs to an application of another team."
        action={
          <MuiLink component={Link} to="/incidents">
            Back to incidents
          </MuiLink>
        }
      />
    );
  }

  if (isPending) return <IncidentDetailSkeleton />;

  if (isError || !incident) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refetch()} disabled={isFetching}>
            Retry
          </Button>
        }
      >
        The incident could not be loaded.
      </Alert>
    );
  }

  return (
    <Stack spacing={4}>
      <IncidentHeader incident={incident} />
      <IncidentSla incident={incident} />
      <Divider />
      <IncidentBody incident={incident} />
      <IncidentTabs incident={incident} />
    </Stack>
  );
}

export default function IncidentDetailRoute() {
  const { number } = useParams();

  return (
    <Stack spacing={4} sx={{ p: 6 }}>
      <IncidentDetailBody number={number} />
    </Stack>
  );
}
