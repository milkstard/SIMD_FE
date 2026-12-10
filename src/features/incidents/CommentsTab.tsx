import { Box, Divider, Skeleton, Stack } from '@mui/material';
import { EmptyState } from '@/shared/EmptyState';
import { visibleComments } from '@/shared/commentVisibility';
import { useIsResponder } from '@/shared/hooks/useIsResponder';
import { CommentBox } from './CommentBox';
import { CommentItem } from './CommentItem';
import { PagedFooter } from '@/shared/PagedFooter';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { useComments } from './useComments';

function CommentsSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-busy="true" aria-label="Loading comments">
      <Skeleton variant="rounded" height={56} />
      <Skeleton variant="rounded" height={56} />
    </Stack>
  );
}

export function CommentsTab({ incidentId }: { incidentId: string | undefined }) {
  const isResponder = useIsResponder();
  const query = useComments(incidentId);
  const comments = visibleComments(query.comments, isResponder);

  // A failed refetch (not a failed next page) must show even when cached rows are on screen.
  const loadFailed = query.isError && !query.isFetchNextPageError;
  const retry = (
    <QueryErrorAlert
      message="The comments could not be loaded."
      onRetry={() => void query.refetch()}
      retrying={query.isFetching}
    />
  );

  let content;
  if (query.isPending) {
    content = <CommentsSkeleton />;
  } else if (loadFailed && comments.length === 0) {
    content = retry;
  } else if (comments.length === 0 && !query.hasNextPage) {
    content = <EmptyState title="No comments yet" description="Be the first to add one." />;
  } else {
    content = (
      <>
        {loadFailed && retry}
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </Box>
        <PagedFooter
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          isFetchNextPageError={query.isFetchNextPageError}
          onLoadMore={() => void query.fetchNextPage()}
          noun="comments"
        />
      </>
    );
  }

  return (
    <Stack spacing={3}>
      {content}
      <Divider />
      {/* Keyed so a draft and its files never follow the user to another incident. */}
      <CommentBox key={incidentId} incidentId={incidentId} />
    </Stack>
  );
}
