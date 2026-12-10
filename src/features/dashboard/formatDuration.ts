const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/**
 * Minutes as `<1m`, `42m`, `1h 42m` or, from 24 h, `1d 3h` (minutes dropped).
 * `null` when there is nothing to show.
 */
export function formatDuration(minutes: number | null | undefined): string | null {
  if (minutes == null || !Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 1) return '<1m';

  const total = Math.round(minutes);
  if (total < MINUTES_PER_HOUR) return `${total}m`;

  if (total < MINUTES_PER_DAY) {
    const rest = total % MINUTES_PER_HOUR;
    const hours = `${Math.floor(total / MINUTES_PER_HOUR)}h`;
    return rest ? `${hours} ${rest}m` : hours;
  }

  const days = `${Math.floor(total / MINUTES_PER_DAY)}d`;
  const hours = Math.floor((total % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  return hours ? `${days} ${hours}h` : days;
}
