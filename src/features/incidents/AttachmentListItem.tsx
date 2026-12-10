import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useId } from 'react';
import { formatBytes } from '@/shared/attachments/attachmentRules';
import type { Attachment } from '@/shared/attachments/useUploadAttachment';
import { ScanStatusBadge } from '@/shared/ScanStatusBadge';
import { TimeAgo } from '@/shared/TimeAgo';
import { downloadUrl } from './downloadUrl';

/** A download is offered only for a `Clean` file; any other or missing status fails closed. */
export function AttachmentListItem({ attachment }: { attachment: Attachment }) {
  const hintId = useId();
  const { id, scanStatus, sizeBytes, contentType, uploadedBy, uploadedAt } = attachment;
  const fileName = attachment.fileName ?? 'Unnamed file';

  return (
    <Stack
      component="li"
      spacing={1}
      sx={{ listStyle: 'none', py: 2, borderBottom: 1, borderColor: 'divider' }}
    >
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
            {fileName}
          </Typography>
          <Typography variant="caption" component="p" color="text.secondary">
            {contentType ?? 'Unknown type'} ·{' '}
            {sizeBytes === undefined ? '—' : formatBytes(sizeBytes)} ·{' '}
            {uploadedBy?.displayName ?? 'Unknown user'} · <TimeAgo value={uploadedAt} />
          </Typography>
        </Box>
        {scanStatus && <ScanStatusBadge status={scanStatus} />}
        {scanStatus === 'Clean' && id && (
          <Button
            component="a"
            href={downloadUrl(id)}
            // Keeps the page in place if the server answers with an error instead of the redirect.
            download
            variant="outlined"
            size="small"
            aria-label={`Download ${fileName}`}
          >
            Download
          </Button>
        )}
        {scanStatus === 'Pending' && (
          <Button
            variant="outlined"
            size="small"
            disabled
            aria-label={`Download ${fileName}`}
            aria-describedby={hintId}
          >
            Download
          </Button>
        )}
      </Stack>
      {scanStatus === 'Pending' && (
        <Typography id={hintId} variant="caption" color="text.secondary">
          Available once the virus scan finishes.
        </Typography>
      )}
      {scanStatus === 'Infected' && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'error.main' }}>
          <WarningAmberOutlined fontSize="small" />
          <Typography variant="body2">
            This file failed the virus scan and cannot be downloaded.
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}
