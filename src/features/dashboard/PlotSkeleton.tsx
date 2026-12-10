import { Skeleton } from '@mui/material';
import { PLOT_HEIGHT } from './plotHeight';

/** Shown while the summary loads and while a plot's chunk loads. */
export function PlotSkeleton() {
  return <Skeleton variant="rounded" height={PLOT_HEIGHT} />;
}
