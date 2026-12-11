import { describe, expect, it } from 'vitest';
import { createPrng } from '../prng';

describe('minesweeper deterministic PRNG', () => {
  it('produces identical 32-bit sequences for identical seeds', () => {
    const a = createPrng(123456);
    const b = createPrng(123456);

    const seqA = Array.from({ length: 32 }, () => a.nextUint32());
    const seqB = Array.from({ length: 32 }, () => b.nextUint32());
    expect(seqA).toEqual(seqB);
  });

  it('handles zero seed gracefully and stays within unsigned 32-bit bounds', () => {
    const rng = createPrng(0);
    for (let i = 0; i < 64; i++) {
      const value = rng.nextUint32();
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('generates bounded integers in [0, bound - 1] and rejects invalid bounds', () => {
    const rng = createPrng(42);
    for (let i = 0; i < 200; i++) {
      const n = rng.nextInt(17);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(17);
    }
    expect(() => rng.nextInt(0)).toThrow(RangeError);
    expect(() => rng.nextInt(-5)).toThrow(RangeError);
  });
});
