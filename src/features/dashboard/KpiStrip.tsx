import { Box, Stack } from '@mui/material';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { formatDuration } from './formatDuration';
import { KpiTile } from './KpiTile';
import { useDashboardSummary } from './useDashboardSummary';

/** Open, Unassigned, SLA breached and MTTR, all read from the 7-day summary. */
export function KpiStrip() {
  const { data, isPending, isError, isFetching, refetch } = useDashboardSummary('7d');
  const retry = () => void refetch();

  if (isError && !data) {
    return (
      <QueryErrorAlert
        message="Couldn't load the dashboard figures."
        onRetry={retry}
        retrying={isFetching}
      />
    );
  }

  return (
    <Stack component="section" aria-label="Key figures" aria-busy={isPending} spacing={6}>
      {isError && (
        <QueryErrorAlert
          message="Couldn't refresh the dashboard figures. Showing the last values."
          onRetry={retry}
          retrying={isFetching}
        />
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 6,
        }}
      >
        <KpiTile label="Open" value={data?.openTotal ?? null} loading={isPending} />
        <KpiTile label="Unassigned" value={data?.unassigned ?? null} loading={isPending} />
        <KpiTile
          label="SLA breached"
          value={data?.slaBreached ?? null}
          tone={(data?.slaBreached ?? 0) > 0 ? 'alert' : 'neutral'}
          loading={isPending}
        />
        <KpiTile
          label="MTTR this week"
          value={formatDuration(data?.mttrMinutes)}
          loading={isPending}
        />
      </Box>
    </Stack>
  );
}
