import { Alert, Box, Button, Typography } from '@mui/material';

interface PagedFooterProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  onLoadMore: () => void;
  /** What the next page holds, for the copy ("comments", "history entries"). */
  noun: string;
  /** Replaces the default "Load more {noun}". */
  loadMoreLabel?: string;
  /** Rows loaded so far, shown as "N shown". Never a total: the lists are filtered and cursor paged. */
  shown?: number;
  /** Also disables the buttons, e.g. while the list refetches. */
  disabled?: boolean;
}

/** "Load more" for cursor-paged lists, with an inline retry when the next page fails. */
export function PagedFooter({
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  onLoadMore,
  noun,
  loadMoreLabel = `Load more ${noun}`,
  shown,
  disabled = false,
}: PagedFooterProps) {
  if (isFetchNextPageError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={onLoadMore}
            disabled={isFetchingNextPage || disabled}
          >
            Retry
          </Button>
        }
      >
        The next {noun} could not be loaded.
      </Alert>
    );
  }
  if (!hasNextPage && shown === undefined) return null;
  return (
    <Box sx={{ py: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3 }}>
      {hasNextPage && (
        <Button
          variant="outlined"
          size="small"
          onClick={onLoadMore}
          disabled={isFetchingNextPage || disabled}
        >
          {isFetchingNextPage ? `Loading ${noun}` : loadMoreLabel}
        </Button>
      )}
      {shown !== undefined && (
        <Typography variant="caption" color="text.secondary">
          {shown} shown
        </Typography>
      )}
    </Box>
  );
}
