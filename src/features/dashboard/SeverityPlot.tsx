import { useTheme } from '@mui/material';
import {
  Bar,
  BarChart,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';
import { palette } from '@/shared/palette';
import type { Severity } from '@/types/severity';
import { PLOT_HEIGHT } from './plotHeight';

export interface SeverityPoint {
  severity: Severity;
  open: number;
}

const TOKENS = {
  Critical: 'sevCritical',
  High: 'sevHigh',
  Medium: 'sevMedium',
  Low: 'sevLow',
} as const satisfies Record<Severity, string>;

export function SeverityPlot({ points }: { points: SeverityPoint[] }) {
  const colours = palette(useTheme());
  const tick = { fill: colours.text.secondary, fontSize: 12 };
  const bar = (props: BarShapeProps) => {
    // `payload` is the data point the bar was built from.
    const { severity } = props.payload as SeverityPoint;
    return <Rectangle {...props} fill={colours[TOKENS[severity]]} />;
  };

  return (
    // The list next to the chart is its text alternative.
    <div aria-hidden>
      <ResponsiveContainer
        width="100%"
        height={PLOT_HEIGHT}
        initialDimension={{ width: 320, height: PLOT_HEIGHT }}
      >
        <BarChart data={points} margin={{ top: 20 }} accessibilityLayer={false}>
          <XAxis dataKey="severity" tick={tick} stroke={colours.divider} interval={0} />
          <YAxis allowDecimals={false} width={32} tick={tick} stroke={colours.divider} />
          <Bar dataKey="open" shape={bar} isAnimationActive={false} maxBarSize={56}>
            <LabelList dataKey="open" position="top" fill={colours.text.primary} fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
