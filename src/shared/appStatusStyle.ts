import ChangeHistoryOutlined from '@mui/icons-material/ChangeHistoryOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import ReportOutlined from '@mui/icons-material/ReportOutlined';
import type { Theme } from '@mui/material';
import type { ElementType } from 'react';
import type { AppStatus } from '@/types/appStatus';
import { palette } from './palette';

interface AppStatusStyle {
  Icon: ElementType;
  ink: (t: Theme) => string;
  tint: (t: Theme) => string;
}

const STYLES: Record<AppStatus, AppStatusStyle> = {
  Operational: {
    Icon: CheckCircleOutlined,
    ink: (t) => palette(t).success.main,
    tint: (t) => palette(t).statusOperationalTint,
  },
  Degraded: {
    Icon: ChangeHistoryOutlined,
    ink: (t) => palette(t).sevHigh,
    tint: (t) => palette(t).sevHighTint,
  },
  Outage: {
    Icon: ReportOutlined,
    ink: (t) => palette(t).sevCritical,
    tint: (t) => palette(t).sevCriticalTint,
  },
};

// A status this build does not know (version skew), or none at all, stays neutral: never "healthy" by default.
const UNKNOWN: AppStatusStyle = {
  Icon: HelpOutlineOutlined,
  ink: (t) => palette(t).text.secondary,
  tint: (t) => palette(t).background.paper,
};

export function appStatusStyle(status: AppStatus | undefined): AppStatusStyle {
  // Own-property check: keys like "constructor" must not come through from the prototype chain.
  return status && Object.hasOwn(STYLES, status) ? STYLES[status] : UNKNOWN;
}
