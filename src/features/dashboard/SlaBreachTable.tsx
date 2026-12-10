import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { IncidentNumberLink } from '@/shared/IncidentNumberLink';
import { palette } from '@/shared/palette';
import { SeverityChip } from '@/shared/SeverityChip';
import { StatusBadge } from '@/shared/StatusBadge';
import { SEVERITIES } from '@/types/severity';
import { DueTime } from './DueTime';
import type { BreachedIncident } from './useSlaBreaches';

const COLUMNS = ['Number', 'Title', 'Application', 'Severity', 'Status', 'Assignee', 'Resolve due'];

export function SlaBreachTable({ rows }: { rows: BreachedIncident[] }) {
  return (
    // Scrolls inside its own box on narrow screens; focusable so the keyboard can scroll it.
    <TableContainer
      role="group"
      aria-label="Breached incidents table"
      tabIndex={0}
      sx={{ overflowX: 'auto' }}
    >
      <Table size="small">
        <TableHead>
          <TableRow sx={(t) => ({ bgcolor: palette(t).surface200 })}>
            {COLUMNS.map((column) => (
              <TableCell key={column} sx={{ px: 3, whiteSpace: 'nowrap' }}>
                <Typography variant="overline" component="span">
                  {column}
                </Typography>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id ?? row.number}
              sx={{ '& td': { px: 3, height: 40, typography: 'body1' } }}
            >
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <IncidentNumberLink number={row.number} />
              </TableCell>
              <TableCell sx={{ minWidth: 200, '&&': { fontWeight: 600 } }}>{row.title}</TableCell>
              <TableCell>{row.application?.name}</TableCell>
              <TableCell>
                {row.severity && SEVERITIES.includes(row.severity) && (
                  <SeverityChip severity={row.severity} compact />
                )}
              </TableCell>
              <TableCell>{row.status && <StatusBadge status={row.status} />}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {row.assignee?.displayName ?? 'Unassigned'}
              </TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <DueTime value={row.resolveDueAt} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
