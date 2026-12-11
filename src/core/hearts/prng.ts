import { heartsRankValue, type Card, type Rank, type Suit } from './types';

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
    // Rejection sampling avoids modulo bias using 32-bit arithmetic.
    const limit = ((0x100000000 - ub) % ub) >>> 0;
    let r = nextUint32();
    while (r < limit) {
      r = nextUint32();
    }
    return (r % ub) | 0;
  }

  return { nextUint32, nextInt };
}

export function makeCard(suit: Suit, rank: Rank): Card {
  return {
    id: suit * 13 + rank,
    suit,
    rank,
  };
}

export function cardFromId(id: number): Card {
  if (!Number.isInteger(id) || id < 1 || id > 52) {
    throw new RangeError(`Card id must be in 1..52, got ${id}`);
  }
  const zero = id - 1;
  const suit = Math.floor(zero / 13) as Suit;
  const rank = ((zero % 13) + 1) as Rank;
  return { id, suit, rank };
}

export function createStandardDeck(): Card[] {
  const deck: Card[] = [];
  for (let s = 0; s < 4; s++) {
    for (let r = 1; r <= 13; r++) {
      deck.push(makeCard(s as Suit, r as Rank));
    }
  }
  return deck;
}

export function shuffleDeck(seed: number): Card[] {
  const rng = createPrng(seed);
  const deck = createStandardDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }
  return deck;
}

/**
 * Alternating black/red suit display order: Clubs -> Diamonds -> Spades -> Hearts.
 */
const SUIT_SORT_INDEX: Readonly<Record<Suit, number>> = {
  0: 0,
  1: 1,
  3: 2,
  2: 3,
};

export function compareHeartsCards(a: Card, b: Card): number {
  const suitDiff = SUIT_SORT_INDEX[a.suit] - SUIT_SORT_INDEX[b.suit];
  if (suitDiff !== 0) {
    return suitDiff;
  }
  return heartsRankValue(a.rank) - heartsRankValue(b.rank);
}

export function sortHeartsHand(cards: readonly Card[]): Card[] {
  return [...cards].sort(compareHeartsCards);
}
