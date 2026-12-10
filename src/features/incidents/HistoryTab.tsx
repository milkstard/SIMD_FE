import { Box, Skeleton, Stack, Typography } from '@mui/material';
import { EmptyState } from '@/shared/EmptyState';
import { TimeAgo } from '@/shared/TimeAgo';
import type { components } from '@/api/generated/schema';
import { PagedFooter } from '@/shared/PagedFooter';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { useHistory } from './useHistory';

type HistoryEntry = components['schemas']['HistoryEntryDto'];

const display = (text: string | null | undefined) => (text ? text : '—');

/**
 * What a row says. A `Comment` row's `newValue` is the comment id and an `Attachment` row's the file name (contract §5),
 * so those read as sentences instead of "Comment: — → <guid>".
 */
function describeChange(entry: HistoryEntry): string {
  switch (entry.field) {
    case 'Comment':
      return 'added a comment';
    case 'Internal comment':
      return 'added an internal comment';
    case 'Attachment':
      return `attached ${display(entry.newValue)}`;
    case 'Internal attachment':
      return `attached ${display(entry.newValue)} (internal)`;
    default:
      return `changed ${entry.field ?? 'a field'}: ${display(entry.oldValue)} → ${display(entry.newValue)}`;
  }
}

export function HistoryTab({ incidentId }: { incidentId: string | undefined }) {
  const query = useHistory(incidentId);

  if (query.isPending) {
    return (
      <Stack spacing={2} role="status" aria-busy="true" aria-label="Loading history">
        <Skeleton variant="rounded" height={40} />
        <Skeleton variant="rounded" height={40} />
      </Stack>
    );
  }
  // A failed refetch (not a failed next page) must show even when cached rows are on screen.
  const loadFailed = query.isError && !query.isFetchNextPageError;
  const retry = (
    <QueryErrorAlert
      message="The history could not be loaded."
      onRetry={() => void query.refetch()}
      retrying={query.isFetching}
    />
  );
  if (loadFailed && query.entries.length === 0) return retry;
  if (query.entries.length === 0) {
    return (
      <EmptyState title="No history yet" description="Changes to this incident will appear here." />
    );
  }

  return (
    <Stack spacing={1}>
      {loadFailed && retry}
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {query.entries.map((entry) => (
          <Box
            component="li"
            key={entry.id}
            sx={{ listStyle: 'none', py: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Typography variant="body2">
              <strong>{entry.actor?.displayName ?? 'System'}</strong> {describeChange(entry)}
            </Typography>
            {entry.note && (
              <Typography variant="body2" color="text.secondary">
                {entry.note}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              <TimeAgo value={entry.at} />
            </Typography>
          </Box>
        ))}
      </Box>
      <PagedFooter
        hasNextPage={query.hasNextPage}
        isFetchingNextPage={query.isFetchingNextPage}
        isFetchNextPageError={query.isFetchNextPageError}
        onLoadMore={() => void query.fetchNextPage()}
        noun="history entries"
      />
    </Stack>
  );
}
