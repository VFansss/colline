import { describe, expect, it } from 'vitest';
import { formatTrayDate, formatTrayTime, msUntilNextMinute } from '../clock';

describe('Desktop tray clock utilities', () => {
  it('computes milliseconds until next minute boundary with 50ms buffer', () => {
    expect(msUntilNextMinute(new Date(2026, 11, 11, 21, 30, 0, 0))).toBe(60_050);
    expect(msUntilNextMinute(new Date(2026, 11, 11, 21, 30, 30, 500))).toBe(29_550);
    expect(msUntilNextMinute(new Date(2026, 11, 11, 21, 30, 59, 999))).toBe(51);
  });

  it('formats 24h IT time and 12h AM/PM EN time consistently', () => {
    const evening = new Date(2026, 11, 11, 21, 30, 0);
    const morningMidnight = new Date(2026, 11, 11, 0, 5, 0);

    expect(formatTrayTime(evening, 'it')).toBe('21:30');
    expect(formatTrayTime(morningMidnight, 'it')).toBe('00:05');

    expect(formatTrayTime(evening, 'en')).toMatch(/^9:30\s?PM$/);
    expect(formatTrayTime(morningMidnight, 'en')).toMatch(/^12:05\s?AM$/);
  });

  it('formats localized full date tooltips in IT and EN', () => {
    const sample = new Date(2026, 11, 11, 21, 30, 0);
    const itDate = formatTrayDate(sample, 'it').toLowerCase();
    const enDate = formatTrayDate(sample, 'en').toLowerCase();

    expect(itDate).toContain('2026');
    expect(itDate).toContain('dicembre');
    expect(enDate).toContain('2026');
    expect(enDate).toContain('december');
  });
});
