import { Box, type Theme } from '@mui/material';
import { APP_STATUS_LABELS, type AppStatus } from '@/types/appStatus';
import { appStatusStyle } from './appStatusStyle';

/** Glyph + word, never colour alone. Only the glyph takes the status colour. */
export function AppStatusLabel({ status }: { status: AppStatus | undefined }) {
  const { Icon, ink } = appStatusStyle(status);
  const known = status && Object.hasOwn(APP_STATUS_LABELS, status);

  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, fontWeight: 600 }}
    >
      <Icon aria-hidden sx={(t: Theme) => ({ fontSize: 16, color: ink(t) })} />
      {known ? APP_STATUS_LABELS[status] : (status ?? 'Unknown')}
    </Box>
  );
}
