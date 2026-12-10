import { Stack } from '@mui/material';
import type { Attachment } from '@/shared/attachments/useUploadAttachment';
import { AttachmentListItem } from './AttachmentListItem';

/** Renders what the API returned, in its order (oldest first); visibility is decided server-side. */
export function AttachmentList({
  attachments,
  label,
}: {
  attachments: readonly Attachment[];
  label: string;
}) {
  return (
    <Stack component="ul" aria-label={label} sx={{ m: 0, p: 0 }}>
      {attachments.map((attachment, index) => (
        <AttachmentListItem key={attachment.id ?? index} attachment={attachment} />
      ))}
    </Stack>
  );
}
