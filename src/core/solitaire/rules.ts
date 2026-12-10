import type { Card, DrawMode, ScoringMode, Suit, TableauCard } from './types';

export function isRedSuit(suit: Suit): boolean {
  // 1: Diamonds, 2: Hearts
  return suit === 1 || suit === 2;
}

export function canPlaceOnFoundation(card: Card, pile: readonly Card[]): boolean {
  if (pile.length === 0) {
    return card.rank === 1;
  }
  const top = pile[pile.length - 1]!;
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(
  card: Card,
  pile: readonly TableauCard[],
): boolean {
  if (pile.length === 0) {
    return card.rank === 13;
  }
  const top = pile[pile.length - 1]!;
  if (!top.faceUp) {
    return false;
  }
  return (
    isRedSuit(card.suit) !== isRedSuit(top.card.suit) &&
    card.rank === top.card.rank - 1
  );
}

export function isValidTableauRun(cards: readonly TableauCard[]): boolean {
  if (cards.length === 0) {
    return false;
  }
  for (let i = 0; i < cards.length; i++) {
    const curr = cards[i]!;
    if (!curr.faceUp) {
      return false;
    }
    if (i > 0) {
      const prev = cards[i - 1]!;
      if (
        isRedSuit(curr.card.suit) === isRedSuit(prev.card.suit) ||
        curr.card.rank !== prev.card.rank - 1
      ) {
        return false;
      }
    }
  }
  return true;
}

export function findTargetFoundation(
  card: Card,
  foundations: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ],
): 0 | 1 | 2 | 3 | -1 {
  // Prefer matching suit foundation first (or first empty slot for Aces).
  for (let i = 0; i < 4; i++) {
    const pile = foundations[i as 0 | 1 | 2 | 3];
    if (pile.length > 0 && canPlaceOnFoundation(card, pile)) {
      return i as 0 | 1 | 2 | 3;
    }
  }
  if (card.rank === 1) {
    for (let i = 0; i < 4; i++) {
      if (foundations[i as 0 | 1 | 2 | 3].length === 0) {
        return i as 0 | 1 | 2 | 3;
      }
    }
  }
  return -1;
}

export function maxStockPasses(
  drawMode: DrawMode,
  scoringMode: ScoringMode,
): number {
  if (scoringMode !== 'vegas') {
    return Number.POSITIVE_INFINITY;
  }
  return drawMode === 1 ? 1 : 3;
}

export function canRecycleStock(
  drawMode: DrawMode,
  scoringMode: ScoringMode,
  stockPasses: number,
): boolean {
  return stockPasses < maxStockPasses(drawMode, scoringMode);
}
