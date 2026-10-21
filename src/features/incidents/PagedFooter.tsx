import { Alert, Box, Button } from '@mui/material';

interface PagedFooterProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  onLoadMore: () => void;
  /** What the next page holds, for the copy ("comments", "history entries"). */
  noun: string;
}

/** "Load more" for the cursor-paged tabs, with an inline retry when the next page fails. */
export function PagedFooter({
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  onLoadMore,
  noun,
}: PagedFooterProps) {
  if (isFetchNextPageError) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={onLoadMore} disabled={isFetchingNextPage}>
            Retry
          </Button>
        }
      >
        The next {noun} could not be loaded.
      </Alert>
    );
  }
  if (!hasNextPage) return null;
  return (
    <Box sx={{ py: 2 }}>
      <Button variant="outlined" size="small" onClick={onLoadMore} disabled={isFetchingNextPage}>
        {isFetchingNextPage ? `Loading ${noun}` : `Load more ${noun}`}
      </Button>
    </Box>
  );
}
