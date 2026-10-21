import { Box } from '@mui/material';
import { sanitizeHtml } from './sanitizeHtml';

/** Renders server-sanitized HTML (incident description, comments) after a second, client-side sanitize pass. */
export function SafeHtml({ html }: { html: string }) {
  return (
    <Box
      sx={{ overflowWrap: 'anywhere', '& p': { m: 0, mb: 2 }, '& pre': { overflowX: 'auto' } }}
      // Only the sanitized output reaches the DOM.
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
    />
  );
}
