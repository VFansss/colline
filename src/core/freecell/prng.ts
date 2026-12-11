import type { Card, Rank, Suit } from './types';

export const MIN_GAME_NUMBER = 1;
export const MAX_GAME_NUMBER = 1_000_000;
export const CLASSIC_MAX_GAME_NUMBER = 32_000;

export function makeCard(suit: Suit, rank: Rank): Card {
  return {
    id: suit * 13 + rank,
    suit,
    rank,
  };
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 1 || suit === 2;
}

export function isOppositeColor(a: Card, b: Card): boolean {
  return isRedSuit(a.suit) !== isRedSuit(b.suit);
}

/**
 * Normalizes a candidate deal number into the valid integer range 1..1000000.
 */
export function clampGameNumber(n: number): number {
  if (!Number.isFinite(n)) {
    return MIN_GAME_NUMBER;
  }
  const intVal = Math.trunc(n);
  if (intVal < MIN_GAME_NUMBER) {
    return MIN_GAME_NUMBER;
  }
  if (intVal > MAX_GAME_NUMBER) {
    return MAX_GAME_NUMBER;
  }
  return intVal;
}

/**
 * Picks a deterministic game number in 1..1000000 from 32-bit entropy.
 */
export function pickRandomGameNumber(entropy: number): number {
  let state = (entropy | 0) ^ 0x9e3779b9;
  state = (Math.imul(state, 214013) + 2531011) | 0;
  const unsigned = state >>> 0;
  return (unsigned % MAX_GAME_NUMBER) + MIN_GAME_NUMBER;
}

/**
 * Deals a deterministic FreeCell board for the given numbered deal (1..1000000)
 * using 32-bit LCG arithmetic matching classic numbered deals (#1, #617, ...).
 */
export function dealGame(
  gameNumber: number,
): [Card[], Card[], Card[], Card[], Card[], Card[], Card[], Card[]] {
  let state = clampGameNumber(gameNumber) | 0;
  const nextRand = (): number => {
    state = (Math.imul(state, 214013) + 2531011) | 0;
    return (state >>> 16) & 0x7fff;
  };

  const deck: Card[] = [];
  for (let i = 0; i < 52; i++) {
    const rank = ((i >> 2) + 1) as Rank;
    const suit = (i & 3) as Suit;
    deck.push(makeCard(suit, rank));
  }

  const cascades: [
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
  ] = [[], [], [], [], [], [], [], []];

  for (let len = 52; len > 0; len--) {
    const j = nextRand() % len;
    const card = deck[j]!;
    deck[j] = deck[len - 1]!;
    cascades[(52 - len) % 8]!.push(card);
  }

  return cascades;
}
