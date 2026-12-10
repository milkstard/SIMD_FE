import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { incidentPath, isIncidentNumber } from './incidentPath';

interface IncidentNumberLinkProps {
  number?: string | null;
  /** For grid cells, which manage focus themselves. */
  tabIndex?: 0 | -1;
}

/** `INC-` number in the mono face, linked to the detail page when it is a valid number. */
export function IncidentNumberLink({ number, tabIndex }: IncidentNumberLinkProps) {
  const label = (
    <Typography variant="monoId" component="span">
      {number}
    </Typography>
  );
  if (!isIncidentNumber(number)) return label;
  return (
    <Link component={RouterLink} to={incidentPath(number)} underline="hover" tabIndex={tabIndex}>
      {label}
    </Link>
  );
}
