import { Paper, Typography } from '@mui/material';
import { useId } from 'react';
import { AppStatusLabel } from '@/shared/AppStatusLabel';
import { appStatusStyle } from '@/shared/appStatusStyle';
import type { AppStatusItem } from './useAppStatus';

/** One application's health. Updates in place: no transition, pulse or slide. */
export function AppStatusTile({ item }: { item: AppStatusItem }) {
  const nameId = useId();
  const open = item.openIncidents;

  return (
    <Paper
      variant="outlined"
      role="group"
      aria-labelledby={nameId}
      data-status={item.status}
      sx={{
        p: 3,
        borderRadius: '3px',
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        bgcolor: appStatusStyle(item.status).tint,
      }}
    >
      <Typography id={nameId} variant="body1" component="h3" sx={{ fontWeight: 600 }}>
        {item.application?.name ?? 'Unnamed application'}
      </Typography>
      <Typography variant="monoId">{item.application?.code}</Typography>
      <Typography variant="body2" component="div">
        <AppStatusLabel status={item.status} />
      </Typography>
      {open !== undefined && (
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {open === 0 ? 'No open incidents' : `${open} open`}
        </Typography>
      )}
    </Paper>
  );
}
