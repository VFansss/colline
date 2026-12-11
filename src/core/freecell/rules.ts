import { isOppositeColor, isRedSuit } from './prng';
import type { Card, HomeCellIndex, Suit } from './types';

export function isValidCascadeSequence(cards: readonly Card[]): boolean {
  if (cards.length === 0) {
    return false;
  }
  for (let i = 0; i < cards.length - 1; i++) {
    const upper = cards[i]!;
    const lower = cards[i + 1]!;
    if (upper.rank !== lower.rank + 1 || !isOppositeColor(upper, lower)) {
      return false;
    }
  }
  return true;
}

/**
 * Returns the start index of the longest valid alternating-color descending run
 * ending at the bottom of the cascade, or -1 if the cascade is empty.
 */
export function getMovableRunStart(cascade: readonly Card[]): number {
  if (cascade.length === 0) {
    return -1;
  }
  let start = cascade.length - 1;
  while (start > 0) {
    const upper = cascade[start - 1]!;
    const lower = cascade[start]!;
    if (upper.rank === lower.rank + 1 && isOppositeColor(upper, lower)) {
      start--;
    } else {
      break;
    }
  }
  return start;
}

export function canStackOnCascade(
  movingTop: Card,
  targetBottom: Card,
): boolean {
  return (
    movingTop.rank === targetBottom.rank - 1 &&
    isOppositeColor(movingTop, targetBottom)
  );
}

export function canPlaceOnHomeCell(
  card: Card,
  pile: readonly Card[],
): boolean {
  if (pile.length === 0) {
    return card.rank === 1;
  }
  const top = pile[pile.length - 1]!;
  return top.suit === card.suit && card.rank === top.rank + 1;
}

/**
 * Finds the canonical HomeCell index where `card` can be placed:
 * the pile already holding `card.suit` if started, or the first empty pile for an Ace.
 */
export function findHomeCellTarget(
  card: Card,
  homeCells: readonly (readonly Card[])[],
): HomeCellIndex | -1 {
  for (let i = 0; i < 4; i++) {
    const pile = homeCells[i]!;
    if (pile.length > 0 && pile[0]!.suit === card.suit) {
      return canPlaceOnHomeCell(card, pile) ? (i as HomeCellIndex) : -1;
    }
  }
  if (card.rank === 1) {
    for (let i = 0; i < 4; i++) {
      if (homeCells[i]!.length === 0) {
        return i as HomeCellIndex;
      }
    }
  }
  return -1;
}

export function countEmptyFreeCells(
  freeCells: readonly (Card | null)[],
): number {
  let empty = 0;
  for (let i = 0; i < 4; i++) {
    if (freeCells[i] === null) {
      empty++;
    }
  }
  return empty;
}

export function countEmptyCascades(
  cascades: readonly (readonly Card[])[],
): number {
  let empty = 0;
  for (let i = 0; i < 8; i++) {
    if (cascades[i]!.length === 0) {
      empty++;
    }
  }
  return empty;
}

/**
 * Classic supermove capacity: (1 + emptyFreeCells) * 2^(usableEmptyCascades).
 * When the target is itself an empty cascade, one empty cascade is excluded.
 */
export function computeMaxSupermove(
  emptyFreeCells: number,
  emptyCascades: number,
  targetIsEmptyCascade: boolean,
): number {
  const usableEmpty = targetIsEmptyCascade
    ? Math.max(0, emptyCascades - 1)
    : emptyCascades;
  return (1 + Math.max(0, emptyFreeCells)) * (1 << usableEmpty);
}

export function getSuitHomeRank(
  suit: Suit,
  homeCells: readonly (readonly Card[])[],
): number {
  for (let i = 0; i < 4; i++) {
    const pile = homeCells[i]!;
    if (pile.length > 0 && pile[0]!.suit === suit) {
      return pile[pile.length - 1]!.rank;
    }
  }
  return 0;
}

/**
 * Determines whether moving `card` to its HomeCell is strictly safe
 * (never needed to hold a lower opposite-color card in the tableau):
 * Aces and 2s are always safe; rank >= 3 requires both opposite-color suits
 * to already have at least `rank - 1` on their HomeCells.
 */
export function isSafeAutoMove(
  card: Card,
  homeCells: readonly (readonly Card[])[],
): boolean {
  if (findHomeCellTarget(card, homeCells) === -1) {
    return false;
  }
  if (card.rank <= 2) {
    return true;
  }
  const needed = card.rank - 1;
  if (isRedSuit(card.suit)) {
    return (
      getSuitHomeRank(0, homeCells) >= needed &&
      getSuitHomeRank(3, homeCells) >= needed
    );
  }
  return (
    getSuitHomeRank(1, homeCells) >= needed &&
    getSuitHomeRank(2, homeCells) >= needed
  );
}

export function hasAnyLegalMove(
  freeCells: readonly (Card | null)[],
  homeCells: readonly (readonly Card[])[],
  cascades: readonly (readonly Card[])[],
): boolean {
  const emptyFree = countEmptyFreeCells(freeCells);
  const emptyCols = countEmptyCascades(cascades);

  if (emptyFree > 0) {
    for (let c = 0; c < 8; c++) {
      if (cascades[c]!.length > 0) {
        return true;
      }
    }
  }

  if (emptyCols > 0) {
    for (let f = 0; f < 4; f++) {
      if (freeCells[f] !== null) {
        return true;
      }
    }
    for (let c = 0; c < 8; c++) {
      if (cascades[c]!.length > 0) {
        return true;
      }
    }
  }

  const exposed: Array<{ card: Card; fromCol: number | null }> = [];
  for (let f = 0; f < 4; f++) {
    const fc = freeCells[f];
    if (fc) {
      exposed.push({ card: fc, fromCol: null });
    }
  }
  for (let c = 0; c < 8; c++) {
    const col = cascades[c]!;
    if (col.length > 0) {
      exposed.push({ card: col[col.length - 1]!, fromCol: c });
    }
  }

  for (const src of exposed) {
    if (findHomeCellTarget(src.card, homeCells) !== -1) {
      return true;
    }
    for (let c = 0; c < 8; c++) {
      if (src.fromCol === c) {
        continue;
      }
      const dst = cascades[c]!;
      if (dst.length > 0 && canStackOnCascade(src.card, dst[dst.length - 1]!)) {
        return true;
      }
    }
  }

  return false;
}
