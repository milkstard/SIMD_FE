import { formatDay } from './formatDay';

describe('formatDay', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['America/Los_Angeles', 'Pacific/Auckland', 'UTC'])(
    'labels the UTC calendar day under %s',
    async (zone) => {
      vi.stubEnv('TZ', zone);
      vi.resetModules();
      // Re-imported so the formatter is built under the stubbed zone.
      const fresh = await import('./formatDay');
      expect(fresh.formatDay('2026-10-13')).toBe('13 Oct');
      expect(fresh.formatDay('2026-01-01')).toBe('1 Jan');
    },
  );

  it.each([null, undefined, '', 'not-a-date'])('shows a dash for %s', (value) => {
    expect(formatDay(value)).toBe('—');
  });
});
