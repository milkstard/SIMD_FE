import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { lazy, Suspense, useState } from 'react';
import { visuallyHidden } from '@/shared/visuallyHidden';
import { ChartCard } from './ChartCard';
import { formatDay } from './formatDay';
import { PlotBoundary } from './PlotBoundary';
import { PlotSkeleton } from './PlotSkeleton';
import { SummaryChartBody } from './SummaryChartBody';
import { useDashboardSummary, type DashboardRange } from './useDashboardSummary';

const TrendPlot = lazy(() => import('./TrendPlot').then((m) => ({ default: m.TrendPlot })));

const RANGES: { value: DashboardRange; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

/** Reported against resolved per UTC day. The range toggle changes this chart only. */
export function TrendChart() {
  const [range, setRange] = useState<DashboardRange>('7d');
  const { data, isPending, isError, isFetching, refetch } = useDashboardSummary(range);
  const points = data?.trend?.length
    ? data.trend.map((point) => ({
        day: formatDay(point.date),
        reported: point.reported ?? 0,
        resolved: point.resolved ?? 0,
      }))
    : null;

  const toggle = (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={range}
      aria-label="Trend range"
      // Clicking the pressed button reports null: keep the current range.
      onChange={(_, next: DashboardRange | null) => next && setRange(next)}
    >
      {RANGES.map(({ value, label }) => (
        <ToggleButton key={value} value={value}>
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );

  return (
    <ChartCard title="Reported vs resolved" action={toggle} busy={isPending}>
      <SummaryChartBody
        subject="the trend chart"
        isPending={isPending}
        isError={isError}
        isFetching={isFetching}
        hasSummary={Boolean(data)}
        onRetry={() => void refetch()}
      >
        {points && (
          <>
            <div style={visuallyHidden}>
              <table>
                <caption>Incidents reported and resolved per day (UTC)</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Reported</th>
                    <th scope="col">Resolved</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point, index) => (
                    <tr key={index}>
                      <th scope="row">{point.day}</th>
                      <td>{point.reported}</td>
                      <td>{point.resolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Only the drawing waits for its chunk; the text alternative shows at once. */}
            <PlotBoundary>
              <Suspense fallback={<PlotSkeleton />}>
                <TrendPlot points={points} />
              </Suspense>
            </PlotBoundary>
          </>
        )}
      </SummaryChartBody>
    </ChartCard>
  );
}
