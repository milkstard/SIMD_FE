import { Skeleton, Stack } from '@mui/material';
import { EmptyState } from '@/shared/EmptyState';
import { PagedFooter } from '@/shared/PagedFooter';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { ChartCard } from './ChartCard';
import { SlaBreachTable } from './SlaBreachTable';
import { useSlaBreaches } from './useSlaBreaches';

const SKELETON_ROWS = 5;

/** The incidents behind the "SLA breached" figure. No count or chart is derived from these rows. */
export function SlaBreachList() {
  const {
    data,
    rows,
    isPending,
    isError,
    isFetching,
    isFetchNextPageError,
    isFetchingNextPage,
    hasNextPage,
    loadMore,
    refetch,
  } = useSlaBreaches();

  return (
    <ChartCard title="SLA breaches" busy={isPending}>
      {/* A failed next page has its own retry under the table. */}
      {isError && !isFetchNextPageError && (
        <QueryErrorAlert
          message={
            data
              ? "Couldn't refresh SLA breaches. Showing the last rows."
              : "Couldn't load SLA breaches."
          }
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      )}
      {isPending && (
        <Stack spacing={2}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={40} />
          ))}
        </Stack>
      )}
      {data && rows.length === 0 && <EmptyState title="No breached incidents" />}
      {rows.length > 0 && (
        <Stack spacing={2}>
          <SlaBreachTable rows={rows} />
          <PagedFooter
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            // A next page requested during a refetch would cancel the refetch.
            disabled={isFetching}
            isFetchNextPageError={isFetchNextPageError}
            onLoadMore={() => void loadMore()}
            noun="breached incidents"
            loadMoreLabel="Load 25 more"
            shown={rows.length}
          />
        </Stack>
      )}
    </ChartCard>
  );
}
