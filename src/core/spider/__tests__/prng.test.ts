import { describe, expect, it } from 'vitest';
import {
  createSpiderDeck,
  createSpiderPrng,
  makeSpiderCard,
  shuffleSpiderDeck,
} from '../prng';
import type { Suit } from '../types';

describe('Spider PRNG & Deck', () => {
  it('produces identical unsigned 32-bit streams for the same seed including 0', () => {
    const a1 = createSpiderPrng(0);
    const a2 = createSpiderPrng(0);
    const b1 = createSpiderPrng(123456);
    const b2 = createSpiderPrng(123456);

    for (let i = 0; i < 20; i++) {
      const v1 = a1.nextUint32();
      expect(v1).toBe(a2.nextUint32());
      expect(v1).toBeGreaterThanOrEqual(0);
      expect(v1).toBeLessThanOrEqual(0xffffffff);
      expect(b1.nextInt(104)).toBe(b2.nextInt(104));
    }
  });

  it('rejects non-positive bounds in nextInt', () => {
    const rng = createSpiderPrng(7);
    expect(() => rng.nextInt(0)).toThrow(RangeError);
    expect(() => rng.nextInt(-5)).toThrow(RangeError);
  });

  it('computes shared CardAtlas IDs as suit * 13 + rank', () => {
    expect(makeSpiderCard(0, 0, 1).cardId).toBe(1);
    expect(makeSpiderCard(1, 0, 13).cardId).toBe(13);
    expect(makeSpiderCard(2, 2, 1).cardId).toBe(27);
    expect(makeSpiderCard(3, 3, 13).cardId).toBe(52);
  });

  it('creates 104 unique-uid cards with exact suit counts per difficulty', () => {
    const checkSuitDistribution = (
      difficulty: 1 | 2 | 4,
      expectedPerSuit: Record<Suit, number>,
    ) => {
      const deck = createSpiderDeck(difficulty);
      expect(deck).toHaveLength(104);
      const uids = new Set(deck.map((c) => c.uid));
      expect(uids.size).toBe(104);

      const counts: Record<Suit, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
      for (const c of deck) {
        counts[c.suit] += 1;
        expect(c.cardId).toBe(c.suit * 13 + c.rank);
      }
      expect(counts).toEqual(expectedPerSuit);
    };

    checkSuitDistribution(1, { 0: 0, 1: 0, 2: 0, 3: 104 });
    checkSuitDistribution(2, { 0: 0, 1: 0, 2: 52, 3: 52 });
    checkSuitDistribution(4, { 0: 26, 1: 26, 2: 26, 3: 26 });
  });

  it('shuffles deterministically for the same seed and difficulty', () => {
    const s1 = shuffleSpiderDeck(4, 98765);
    const s2 = shuffleSpiderDeck(4, 98765);
    const s3 = shuffleSpiderDeck(4, 98766);

    expect(s1).toEqual(s2);
    expect(s1).not.toEqual(s3);
    expect(new Set(s1.map((c) => c.uid)).size).toBe(104);
  });
});
