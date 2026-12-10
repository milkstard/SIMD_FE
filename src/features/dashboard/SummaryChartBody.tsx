import { Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { QueryErrorAlert } from '@/shared/QueryErrorAlert';
import { PlotSkeleton } from './PlotSkeleton';

interface SummaryChartBodyProps {
  /** What failed, e.g. "the severity chart". */
  subject: string;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  hasSummary: boolean;
  onRetry: () => void;
  /** `null` when the summary carries nothing to draw. */
  children: ReactNode;
}

/** Loading, error and "No data" states shared by the summary charts. */
export function SummaryChartBody({
  subject,
  isPending,
  isError,
  isFetching,
  hasSummary,
  onRetry,
  children,
}: SummaryChartBodyProps) {
  if (isPending) return <PlotSkeleton />;

  return (
    <>
      {isError && (
        <QueryErrorAlert
          message={
            hasSummary
              ? `Couldn't refresh ${subject}. Showing the last values.`
              : `Couldn't load ${subject}.`
          }
          onRetry={onRetry}
          retrying={isFetching}
        />
      )}
      {hasSummary &&
        (children ? (
          children
        ) : (
          <Typography variant="body1" color="text.secondary">
            No data
          </Typography>
        ))}
    </>
  );
}
