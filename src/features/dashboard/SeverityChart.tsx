import { lazy, Suspense } from 'react';
import { visuallyHidden } from '@/shared/visuallyHidden';
import { SEVERITIES } from '@/types/severity';
import { ChartCard } from './ChartCard';
import { PlotBoundary } from './PlotBoundary';
import { PlotSkeleton } from './PlotSkeleton';
import { SummaryChartBody } from './SummaryChartBody';
import { useDashboardSummary } from './useDashboardSummary';

// Recharts loads after the page: it is only referenced through these lazy plots.
const SeverityPlot = lazy(() =>
  import('./SeverityPlot').then((m) => ({ default: m.SeverityPlot })),
);

/** Open incidents by severity, from the 7-day summary. */
export function SeverityChart() {
  const { data, isPending, isError, isFetching, refetch } = useDashboardSummary('7d');
  const bySeverity = data?.openBySeverity;
  const points = bySeverity
    ? SEVERITIES.map((severity) => ({ severity, open: bySeverity[severity] ?? 0 }))
    : null;

  return (
    <ChartCard title="Open by severity" busy={isPending}>
      <SummaryChartBody
        subject="the severity chart"
        isPending={isPending}
        isError={isError}
        isFetching={isFetching}
        hasSummary={Boolean(data)}
        onRetry={() => void refetch()}
      >
        {points && (
          <>
            <ul style={visuallyHidden} aria-label="Open incidents by severity">
              {points.map(({ severity, open }) => (
                <li key={severity}>{`${severity}: ${open}`}</li>
              ))}
            </ul>
            {/* Only the drawing waits for its chunk; the text alternative shows at once. */}
            <PlotBoundary>
              <Suspense fallback={<PlotSkeleton />}>
                <SeverityPlot points={points} />
              </Suspense>
            </PlotBoundary>
          </>
        )}
      </SummaryChartBody>
    </ChartCard>
  );
}
