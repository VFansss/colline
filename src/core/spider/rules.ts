import type {
  SpiderCard,
  SpiderHint,
  SpiderTableauCard,
} from './types';

export type DealEligibility = 'ok' | 'empty_stock' | 'empty_column';

export function isMovableRun(
  column: readonly SpiderTableauCard[],
  startIndex: number,
): boolean {
  if (startIndex < 0 || startIndex >= column.length) {
    return false;
  }
  const first = column[startIndex];
  if (!first || !first.faceUp) {
    return false;
  }
  for (let i = startIndex; i < column.length - 1; i++) {
    const cur = column[i]!;
    const next = column[i + 1]!;
    if (!next.faceUp) {
      return false;
    }
    if (cur.card.suit !== next.card.suit) {
      return false;
    }
    if (cur.card.rank !== next.card.rank + 1) {
      return false;
    }
  }
  return true;
}

export function getLongestMovableRunStart(
  column: readonly SpiderTableauCard[],
): number {
  if (column.length === 0) {
    return -1;
  }
  const top = column[column.length - 1]!;
  if (!top.faceUp) {
    return -1;
  }
  let start = column.length - 1;
  for (let i = column.length - 2; i >= 0; i--) {
    const cur = column[i]!;
    const next = column[i + 1]!;
    if (
      !cur.faceUp ||
      cur.card.suit !== next.card.suit ||
      cur.card.rank !== next.card.rank + 1
    ) {
      break;
    }
    start = i;
  }
  return start;
}

export function canDropRun(
  movingRun: readonly SpiderTableauCard[],
  targetColumn: readonly SpiderTableauCard[],
): boolean {
  if (movingRun.length === 0) {
    return false;
  }
  if (targetColumn.length === 0) {
    return true;
  }
  const targetTop = targetColumn[targetColumn.length - 1]!;
  if (!targetTop.faceUp) {
    return false;
  }
  return targetTop.card.rank === movingRun[0]!.card.rank + 1;
}

export function findCompletedRunStart(
  column: readonly SpiderTableauCard[],
): number {
  if (column.length < 13) {
    return -1;
  }
  const start = column.length - 13;
  const first = column[start]!;
  if (!first.faceUp || first.card.rank !== 13) {
    return -1;
  }
  const suit = first.card.suit;
  for (let k = 1; k < 13; k++) {
    const item = column[start + k]!;
    if (!item.faceUp || item.card.suit !== suit || item.card.rank !== 13 - k) {
      return -1;
    }
  }
  return start;
}

export function canDealStockRow(
  tableau: readonly (readonly SpiderTableauCard[])[],
  stock: readonly SpiderCard[],
): DealEligibility {
  if (stock.length < 10) {
    return 'empty_stock';
  }
  for (let col = 0; col < tableau.length; col++) {
    if (tableau[col]!.length === 0) {
      return 'empty_column';
    }
  }
  return 'ok';
}

function wouldCompleteRunOnDrop(
  movingRun: readonly SpiderTableauCard[],
  targetColumn: readonly SpiderTableauCard[],
): boolean {
  if (targetColumn.length + movingRun.length < 13) {
    return false;
  }
  const combined = targetColumn.concat(movingRun);
  return findCompletedRunStart(combined) !== -1;
}

function sameSuitTailLength(column: readonly SpiderTableauCard[]): number {
  const start = getLongestMovableRunStart(column);
  if (start === -1) {
    return 0;
  }
  return column.length - start;
}

export function findAvailableHints(
  tableau: readonly (readonly SpiderTableauCard[])[],
  stock: readonly SpiderCard[],
): SpiderHint[] {
  const moves: Array<Extract<SpiderHint, { readonly kind: 'move' }>> = [];

  for (let fromCol = 0; fromCol < tableau.length; fromCol++) {
    const sourceCol = tableau[fromCol]!;
    if (sourceCol.length === 0) {
      continue;
    }

    for (let cardIndex = 0; cardIndex < sourceCol.length; cardIndex++) {
      if (!isMovableRun(sourceCol, cardIndex)) {
        continue;
      }

      const movingRun = sourceCol.slice(cardIndex);
      const leadCard = movingRun[0]!.card;
      const parentItem = cardIndex > 0 ? sourceCol[cardIndex - 1]! : null;
      const exposesFaceDown = parentItem !== null && !parentItem.faceUp;
      const splitsSameSuitChain =
        parentItem !== null &&
        parentItem.faceUp &&
        parentItem.card.suit === leadCard.suit &&
        parentItem.card.rank === leadCard.rank + 1;
      const parentIsOffSuitRankPlus1 =
        parentItem !== null &&
        parentItem.faceUp &&
        parentItem.card.suit !== leadCard.suit &&
        parentItem.card.rank === leadCard.rank + 1;

      for (let toCol = 0; toCol < tableau.length; toCol++) {
        if (toCol === fromCol) {
          continue;
        }
        const targetCol = tableau[toCol]!;
        if (!canDropRun(movingRun, targetCol)) {
          continue;
        }

        const completesRun = wouldCompleteRunOnDrop(movingRun, targetCol);

        // Do not suggest splitting a valid same-suit run unless it directly finishes K..A.
        if (splitsSameSuitChain && !completesRun) {
          continue;
        }

        if (targetCol.length === 0) {
          // Moving an entire face-up column to an empty column achieves nothing.
          if (cardIndex === 0) {
            continue;
          }
          const priority =
            (completesRun ? 200 : 0) +
            (exposesFaceDown ? 35 : parentIsOffSuitRankPlus1 ? 25 : 15) +
            Math.min(10, movingRun.length);
          moves.push({
            kind: 'move',
            fromCol,
            cardIndex,
            toCol,
            priority,
          });
          continue;
        }

        const targetTop = targetCol[targetCol.length - 1]!.card;
        const targetSameSuit = targetTop.suit === leadCard.suit;

        // Avoid pointless oscillation between two off-suit parents of identical rank.
        if (
          !targetSameSuit &&
          parentIsOffSuitRankPlus1 &&
          !exposesFaceDown &&
          !completesRun
        ) {
          continue;
        }

        const priority =
          (completesRun ? 200 : targetSameSuit ? 80 : 40) +
          (exposesFaceDown ? 15 : 0) +
          (cardIndex === 0 ? 10 : 0) +
          (parentIsOffSuitRankPlus1 && targetSameSuit ? 8 : 0) +
          Math.min(12, movingRun.length);

        moves.push({
          kind: 'move',
          fromCol,
          cardIndex,
          toCol,
          priority,
        });
      }
    }
  }

  moves.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    if (a.fromCol !== b.fromCol) {
      return a.fromCol - b.fromCol;
    }
    if (a.toCol !== b.toCol) {
      return a.toCol - b.toCol;
    }
    return a.cardIndex - b.cardIndex;
  });

  if (moves.length === 0 && canDealStockRow(tableau, stock) === 'ok') {
    return [{ kind: 'deal' }];
  }

  return moves;
}

export function findBestAutoMoveTarget(
  tableau: readonly (readonly SpiderTableauCard[])[],
  fromCol: number,
  cardIndex: number,
): number | null {
  if (fromCol < 0 || fromCol >= tableau.length) {
    return null;
  }
  const sourceCol = tableau[fromCol]!;
  if (!isMovableRun(sourceCol, cardIndex)) {
    return null;
  }

  const movingRun = sourceCol.slice(cardIndex);
  const leadCard = movingRun[0]!.card;
  let bestCol: number | null = null;
  let bestScore = -1;

  for (let toCol = 0; toCol < tableau.length; toCol++) {
    if (toCol === fromCol) {
      continue;
    }
    const targetCol = tableau[toCol]!;
    if (!canDropRun(movingRun, targetCol)) {
      continue;
    }
    if (targetCol.length === 0 && cardIndex === 0) {
      continue;
    }

    let score = 0;
    if (wouldCompleteRunOnDrop(movingRun, targetCol)) {
      score = 400;
    } else if (targetCol.length > 0) {
      const targetTop = targetCol[targetCol.length - 1]!.card;
      if (targetTop.suit === leadCard.suit) {
        score = 200 + Math.min(20, sameSuitTailLength(targetCol));
      } else {
        score = 100;
      }
    } else {
      score = 50;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCol = toCol;
    }
  }

  return bestCol;
}
