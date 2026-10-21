import type { Theme } from '@mui/material';

/** Theme palette that works with and without CSS variables mode. */
export const palette = (t: Theme) => t.vars?.palette ?? t.palette;
