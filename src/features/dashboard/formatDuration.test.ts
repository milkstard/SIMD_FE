import { formatDuration } from './formatDuration';

describe('formatDuration', () => {
  it.each([
    [0, '<1m'],
    [0.9, '<1m'],
    [1, '1m'],
    [42.4, '42m'],
    [59.6, '1h'],
    [60, '1h'],
    [102.4, '1h 42m'],
    [1439, '23h 59m'],
    [1440, '1d'],
    [1630, '1d 3h'],
    [2880, '2d'],
  ])('formats %s minutes as %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });

  it.each([null, undefined, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'returns null for %s',
    (minutes) => {
      expect(formatDuration(minutes)).toBeNull();
    },
  );
});
