import LockOutlined from '@mui/icons-material/LockOutlined';
import { Box, Stack, Typography, type Theme } from '@mui/material';
import { SafeHtml } from '@/shared/SafeHtml';
import { TimeAgo } from '@/shared/TimeAgo';
import { UserAvatar } from '@/shared/UserAvatar';
import type { Comment } from '@/shared/commentVisibility';
import { palette } from '@/shared/palette';
import { AttachmentList } from './AttachmentList';

/** Icon + word + colour, so "internal" never rests on colour alone. */
function InternalBadge() {
  return (
    <Box
      component="span"
      sx={(t) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        px: 2,
        height: 24,
        borderRadius: 1,
        bgcolor: palette(t).brandTint,
        color: palette(t).text.primary,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '16px',
      })}
    >
      <LockOutlined sx={(t: Theme) => ({ fontSize: 16, color: palette(t).primary.main })} />
      Internal
    </Box>
  );
}

export function CommentItem({ comment }: { comment: Comment }) {
  const name = comment.author?.displayName ?? 'Unknown user';

  return (
    <Stack component="li" direction="row" spacing={3} sx={{ listStyle: 'none', py: 3 }}>
      <UserAvatar name={name} decorative />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack
          direction="row"
          spacing={2}
          sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            <TimeAgo value={comment.createdAt} />
          </Typography>
          {comment.editedAt && (
            <Typography variant="caption" color="text.secondary">
              (edited <TimeAgo value={comment.editedAt} />)
            </Typography>
          )}
          {comment.isInternal && <InternalBadge />}
        </Stack>
        <Box sx={{ mt: 1 }}>
          <SafeHtml html={comment.body ?? ''} />
        </Box>
        {!!comment.attachments?.length && (
          <AttachmentList attachments={comment.attachments} label="Comment attachments" />
        )}
      </Box>
    </Stack>
  );
}
