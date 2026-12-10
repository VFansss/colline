import { describe, expect, it } from 'vitest';
import {
  cardFromId,
  createPrng,
  createStandardDeck,
  makeCard,
  shuffleDeck,
} from '../prng';

describe('solitaire prng & deck', () => {
  it('produces identical sequences for identical 32-bit seeds', () => {
    const a = createPrng(123456789);
    const b = createPrng(123456789);
    for (let i = 0; i < 32; i++) {
      expect(a.nextUint32()).toBe(b.nextUint32());
    }
  });

  it('handles seed 0 and negative 32-bit integers deterministically', () => {
    const z1 = createPrng(0);
    const z2 = createPrng(0);
    expect(z1.nextUint32()).toBe(z2.nextUint32());
    expect(z1.nextUint32()).toBeGreaterThanOrEqual(0);
    expect(z1.nextUint32()).toBeLessThanOrEqual(0xffffffff);

    const neg = createPrng(-42);
    for (let i = 0; i < 20; i++) {
      const v = neg.nextInt(52);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(52);
    }
  });

  it('shuffles all 52 unique cards deterministically', () => {
    const deckA = shuffleDeck(2026);
    const deckB = shuffleDeck(2026);
    const deckC = shuffleDeck(2027);

    expect(deckA).toEqual(deckB);
    expect(deckA).not.toEqual(deckC);
    expect(deckA).toHaveLength(52);

    const ids = new Set(deckA.map((c) => c.id));
    expect(ids.size).toBe(52);
    for (let id = 1; id <= 52; id++) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it('maps card IDs 1..52 consistently in suit order', () => {
    const std = createStandardDeck();
    expect(std).toHaveLength(52);
    expect(std[0]).toEqual(makeCard(0, 1));
    expect(std[12]).toEqual(makeCard(0, 13));
    expect(std[13]).toEqual(makeCard(1, 1));
    expect(std[26]).toEqual(makeCard(2, 1));
    expect(std[51]).toEqual(makeCard(3, 13));

    for (let id = 1; id <= 52; id++) {
      const c = cardFromId(id);
      expect(makeCard(c.suit, c.rank)).toEqual(c);
    }
    expect(() => cardFromId(0)).toThrow();
    expect(() => cardFromId(53)).toThrow();
  });
});
