import { Box, Paper, Stack, Typography } from '@mui/material';
import { useId, type ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  /** Optional control in the header, e.g. a range toggle. */
  action?: ReactNode;
  busy: boolean;
  children: ReactNode;
}

export function ChartCard({ title, action, busy, children }: ChartCardProps) {
  const headingId = useId();

  return (
    // minWidth 0: a grid or flex item must be allowed to shrink below its chart's width.
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby={headingId}
      aria-busy={busy}
      sx={{ p: 4, minWidth: 0 }}
    >
      <Stack spacing={4}>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Typography id={headingId} variant="heading" component="h2">
            {title}
          </Typography>
          {action}
        </Box>
        {children}
      </Stack>
    </Paper>
  );
}
