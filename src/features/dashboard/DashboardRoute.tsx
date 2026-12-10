import { Box, Stack, Typography } from '@mui/material';
import { useDashboardSubscription } from '@/realtime';
import { AppStatusBoard } from './AppStatusBoard';
import { KpiStrip } from './KpiStrip';
import { SeverityChart } from './SeverityChart';
import { TrendChart } from './TrendChart';

export default function DashboardRoute() {
  useDashboardSubscription();

  return (
    <Stack spacing={6} sx={{ p: 6 }}>
      <Typography variant="titlePage" component="h1">
        Monitor
      </Typography>
      {/* Fixed order, impact first: KPIs, app status board, severity chart and breach list, trend. */}
      <KpiStrip />
      <AppStatusBoard />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))',
          gap: 6,
        }}
      >
        <SeverityChart />
      </Box>
      <TrendChart />
    </Stack>
  );
}
