const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** `YYYY-MM-DD` is a UTC calendar day: it is labelled as that day in every time zone. */
export function formatDay(value: string | null | undefined): string {
  const date = value ? new Date(`${value}T00:00:00Z`) : null;
  return date && !Number.isNaN(date.getTime()) ? day.format(date) : '—';
}
