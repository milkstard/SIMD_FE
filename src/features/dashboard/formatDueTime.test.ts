import { formatDueTime } from './formatDueTime';

describe('formatDueTime', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['UTC', '18 Oct 13:40'],
    ['America/Los_Angeles', '18 Oct 06:40'],
    ['Pacific/Auckland', '19 Oct 02:40'],
  ])('shows the local date and 24-hour time in %s', (zone, expected) => {
    vi.stubEnv('TZ', zone);
    expect(formatDueTime('2026-10-18T13:40:00Z')).toBe(expected);
  });

  it('shows midnight as 00:00', () => {
    vi.stubEnv('TZ', 'UTC');
    expect(formatDueTime('2026-10-18T00:00:00Z')).toBe('18 Oct 00:00');
  });

  it.each([undefined, null, '', 'not a date'])('shows a dash for %s', (value) => {
    expect(formatDueTime(value)).toBe('—');
  });
});
