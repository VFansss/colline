import { describe, expect, it } from 'vitest';
import {
  cardFromId,
  createPrng,
  createStandardDeck,
  makeCard,
  shuffleDeck,
  sortHeartsHand,
} from '../index';

describe('Hearts PRNG and Deck', () => {
  it('generates identical deterministic 32-bit sequences for the same seed', () => {
    const a = createPrng(0x1234abcd);
    const b = createPrng(0x1234abcd);
    const seqA = Array.from({ length: 16 }, () => a.nextUint32());
    const seqB = Array.from({ length: 16 }, () => b.nextUint32());
    expect(seqA).toEqual(seqB);

    for (const val of seqA) {
      expect(Number.isInteger(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('handles zero seed without degenerating and respects nextInt bounds', () => {
    const rng = createPrng(0);
    for (let i = 0; i < 64; i++) {
      const n = rng.nextInt(52);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(52);
    }
    expect(() => rng.nextInt(0)).toThrow(RangeError);
  });

  it('shuffles all 52 unique cards with canonical suit*13+rank IDs', () => {
    const base = createStandardDeck();
    expect(base).toHaveLength(52);
    expect(makeCard(0, 2).id).toBe(2); // 2 of Clubs
    expect(makeCard(3, 12).id).toBe(51); // Q of Spades
    expect(cardFromId(2)).toEqual({ id: 2, suit: 0, rank: 2 });
    expect(cardFromId(51)).toEqual({ id: 51, suit: 3, rank: 12 });

    const deckA = shuffleDeck(42);
    const deckB = shuffleDeck(42);
    expect(deckA).toEqual(deckB);

    const ids = new Set(deckA.map((c) => c.id));
    expect(ids.size).toBe(52);
    for (let id = 1; id <= 52; id++) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it('sorts Hearts hands in Clubs -> Diamonds -> Spades -> Hearts order with Ace highest', () => {
    const unsorted = [
      makeCard(2, 1), // A♥
      makeCard(2, 4), // 4♥
      makeCard(3, 1), // A♠
      makeCard(3, 2), // 2♠
      makeCard(1, 13), // K♦
      makeCard(0, 1), // A♣
      makeCard(0, 2), // 2♣
    ];
    const sorted = sortHeartsHand(unsorted);
    expect(sorted.map((c) => `${c.suit}:${c.rank}`)).toEqual([
      '0:2',
      '0:1',
      '1:13',
      '3:2',
      '3:1',
      '2:4',
      '2:1',
    ]);
  });
});
