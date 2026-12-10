import { Tooltip, Typography } from '@mui/material';
import { formatDueTime } from './formatDueTime';

const full = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

/** Absolute deadline, so it cannot go stale on screen. The live countdown is FE-10. */
export function DueTime({ value }: { value?: string | null }) {
  const text = formatDueTime(value);
  if (!value || text === '—') return <span>{text}</span>;

  return (
    <Tooltip title={full.format(new Date(value))}>
      <Typography variant="monoTime" component="time" dateTime={value}>
        {text}
      </Typography>
    </Tooltip>
  );
}
