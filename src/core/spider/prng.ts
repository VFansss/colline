import type { Rank, SpiderCard, SpiderDifficulty, Suit } from './types';

export interface DeterministicPrng {
  /** Returns unsigned 32-bit integer in [0, 0xFFFFFFFF]. */
  nextUint32(): number;
  /** Returns deterministic integer in [0, bound - 1]. */
  nextInt(bound: number): number;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32 variant) strictly using 32-bit integer ops.
 */
export function createSpiderPrng(seed: number): DeterministicPrng {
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

export function makeSpiderCard(uid: number, suit: Suit, rank: Rank): SpiderCard {
  return {
    uid,
    cardId: suit * 13 + rank,
    suit,
    rank,
  };
}

/**
 * Builds a 104-card Spider deck (8 complete A..K sequences) matching difficulty:
 * - 1 suit: 8x Spades (suit 3)
 * - 2 suits: 4x Spades (suit 3) + 4x Hearts (suit 2)
 * - 4 suits: 2x Clubs (0), Diamonds (1), Hearts (2), Spades (3)
 */
export function createSpiderDeck(difficulty: SpiderDifficulty): SpiderCard[] {
  const suits: readonly Suit[] =
    difficulty === 1
      ? [3, 3, 3, 3, 3, 3, 3, 3]
      : difficulty === 2
        ? [3, 3, 3, 3, 2, 2, 2, 2]
        : [0, 1, 2, 3, 0, 1, 2, 3];

  const deck: SpiderCard[] = [];
  let uid = 0;
  for (const suit of suits) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push(makeSpiderCard(uid, suit, rank as Rank));
      uid += 1;
    }
  }
  return deck;
}

export function shuffleSpiderDeck(
  difficulty: SpiderDifficulty,
  seed: number,
): SpiderCard[] {
  const rng = createSpiderPrng(seed);
  const deck = createSpiderDeck(difficulty);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }
  return deck;
}
