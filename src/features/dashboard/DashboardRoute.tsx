import { Stack, Typography } from '@mui/material';
import { useDashboardSubscription } from '@/realtime';
import { AppStatusBoard } from './AppStatusBoard';
import { KpiStrip } from './KpiStrip';
import { SeverityChart } from './SeverityChart';
import { SlaBreachList } from './SlaBreachList';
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
      <SeverityChart />
      {/* Its own row: seven columns do not fit in half the width. */}
      <SlaBreachList />
      <TrendChart />
    </Stack>
  );
}
