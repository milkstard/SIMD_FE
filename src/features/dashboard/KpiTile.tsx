import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Box, Paper, Skeleton, Typography } from '@mui/material';
import { useId } from 'react';
import { palette } from '@/shared/palette';

interface KpiTileProps {
  label: string;
  /** `null` shows "No data". */
  value: string | number | null;
  /** `alert` is only for SLA breaches above zero (design system). */
  tone?: 'neutral' | 'alert';
  loading?: boolean;
}

export function KpiTile({ label, value, tone = 'neutral', loading = false }: KpiTileProps) {
  const labelId = useId();
  const alert = tone === 'alert' && !loading;

  return (
    <Paper
      variant="outlined"
      role="group"
      aria-labelledby={labelId}
      data-tone={alert ? 'alert' : 'neutral'}
      sx={{
        p: 4,
        borderRadius: '6px',
        ...(alert && { bgcolor: (t) => palette(t).sevCriticalTint }),
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {alert && (
          // The glyph and the label carry the alert; colour alone never does.
          <WarningAmberOutlined
            titleAccess="Needs attention"
            fontSize="small"
            sx={{ color: (t) => palette(t).sevCritical }}
          />
        )}
        <Typography id={labelId} variant="overline" component="h2" color="text.secondary">
          {label}
        </Typography>
      </Box>
      {loading ? (
        <Skeleton variant="text" width={96} sx={{ fontSize: 40 }} />
      ) : value === null ? (
        <Typography variant="body1" color="text.secondary" sx={{ lineHeight: '44px' }}>
          No data
        </Typography>
      ) : (
        <Typography
          variant="displayKpi"
          sx={{
            fontVariantNumeric: 'tabular-nums',
            ...(alert && { color: (t) => palette(t).sevCritical }),
          }}
        >
          {value}
        </Typography>
      )}
    </Paper>
  );
}
