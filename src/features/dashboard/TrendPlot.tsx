import { useTheme } from '@mui/material';
import { Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { palette } from '@/shared/palette';
import { PLOT_HEIGHT } from './plotHeight';

export interface TrendPoint {
  day: string;
  reported: number;
  resolved: number;
}

export function TrendPlot({ points }: { points: TrendPoint[] }) {
  const colours = palette(useTheme());
  const tick = { fill: colours.text.secondary, fontSize: 12 };
  const reported = colours.primary.main;
  const resolved = colours.success.main;

  return (
    // The table next to the chart is its text alternative.
    <div aria-hidden>
      <ResponsiveContainer
        width="100%"
        height={PLOT_HEIGHT}
        initialDimension={{ width: 640, height: PLOT_HEIGHT }}
      >
        <LineChart data={points} accessibilityLayer={false}>
          <XAxis dataKey="day" tick={tick} stroke={colours.divider} minTickGap={16} />
          <YAxis allowDecimals={false} width={32} tick={tick} stroke={colours.divider} />
          <Tooltip
            isAnimationActive={false}
            contentStyle={{
              background: colours.background.paper,
              border: `1px solid ${colours.divider}`,
              color: colours.text.primary,
            }}
          />
          <Legend iconType="plainline" />
          {/* Told apart by line style and dot shape as well as colour. */}
          <Line
            dataKey="reported"
            name="Reported (solid)"
            stroke={reported}
            strokeWidth={2}
            dot={{ r: 3, fill: reported }}
            isAnimationActive={false}
          />
          <Line
            dataKey="resolved"
            name="Resolved (dashed)"
            stroke={resolved}
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={{ r: 3, fill: colours.background.paper }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
