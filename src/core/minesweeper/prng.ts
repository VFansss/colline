export interface DeterministicPrng {
  /** Returns unsigned 32-bit integer in [0, 0xFFFFFFFF]. */
  nextUint32(): number;
  /** Returns deterministic integer in [0, bound - 1]. */
  nextInt(bound: number): number;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32 variant) strictly using 32-bit integer ops.
 */
export function createPrng(seed: number): DeterministicPrng {
  let state = (seed | 0) >>> 0;
  if (state === 0) {
    state = 0x9e3779b9;
  }

  function nextUint32(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  function nextInt(bound: number): number {
    const b = bound | 0;
    if (b <= 0) {
      throw new RangeError(`nextInt bound must be positive, got ${bound}`);
    }
    const ub = b >>> 0;
    const limit = ((0x100000000 - ub) % ub) >>> 0;
    let r = nextUint32();
    while (r < limit) {
      r = nextUint32();
    }
    return (r % ub) | 0;
  }

  return { nextUint32, nextInt };
}
