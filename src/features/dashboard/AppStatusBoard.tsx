import { Box, Skeleton, Stack, Typography } from '@mui/material';
import { useId } from 'react';
import { EmptyState } from '@/shared/EmptyState';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { AppStatusTile } from './AppStatusTile';
import { useAppStatus } from './useAppStatus';

const SKELETON_TILES = 6;

const grid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
  gap: 2,
};

/** Health per application, in the server's order. The status is derived by the server, never here. */
export function AppStatusBoard() {
  const headingId = useId();
  const { data, isPending, isError, isFetching, refetch } = useAppStatus();
  const retry = () => void refetch();

  return (
    <Stack component="section" aria-labelledby={headingId} aria-busy={isPending} spacing={4}>
      <Typography id={headingId} variant="heading" component="h2">
        Application status
      </Typography>
      {isError && (
        <QueryErrorAlert
          message={
            data
              ? "Couldn't refresh application status. Showing the last values."
              : "Couldn't load application status."
          }
          onRetry={retry}
          retrying={isFetching}
        />
      )}
      {isPending && (
        <Box sx={grid}>
          {Array.from({ length: SKELETON_TILES }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={112} />
          ))}
        </Box>
      )}
      {data?.length === 0 && (
        <EmptyState
          title="No applications"
          description="No active applications belong to your teams."
        />
      )}
      {data && data.length > 0 && (
        <Box sx={grid}>
          {data.map((item) => (
            <AppStatusTile key={item.application?.id} item={item} />
          ))}
        </Box>
      )}
    </Stack>
  );
}
