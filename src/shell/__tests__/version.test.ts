import { describe, expect, it } from 'vitest';
import pkg from '../../../package.json';
import { APP_VERSION, formatAppVersion } from '../version';

describe('app version metadata', () => {
  it('injects the exact version from package.json', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('formats version strings with a single v prefix', () => {
    expect(formatAppVersion('1.0.0')).toBe('v1.0.0');
    expect(formatAppVersion('v1.2.3')).toBe('v1.2.3');
    expect(formatAppVersion('  2.0.0  ')).toBe('v2.0.0');
  });
});
