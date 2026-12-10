import type { DrawMode, PileLocation, ScoringMode, SolitaireOptions } from './types';

export function clampScore(score: number, scoringMode: ScoringMode): number {
  if (scoringMode === 'standard') {
    return score < 0 ? 0 : score | 0;
  }
  if (scoringMode === 'vegas') {
    return score | 0;
  }
  return 0;
}

export function initialDealScore(
  options: SolitaireOptions,
  previousScore: number,
  previousWasVegas: boolean,
): number {
  if (options.scoringMode === 'vegas') {
    if (options.cumulativeScore && previousWasVegas) {
      return (previousScore - 52) | 0;
    }
    return -52;
  }
  return 0;
}

export function moveScoreDelta(
  fromZone: PileLocation['zone'],
  toZone: PileLocation['zone'],
  scoringMode: ScoringMode,
): number {
  if (scoringMode === 'none') {
    return 0;
  }
  if (scoringMode === 'vegas') {
    if (toZone === 'foundation' && fromZone !== 'foundation') {
      return 5;
    }
    if (fromZone === 'foundation' && toZone === 'tableau') {
      return -5;
    }
    return 0;
  }
  // Standard scoring
  if (fromZone === 'waste' && toZone === 'tableau') {
    return 5;
  }
  if (
    (fromZone === 'waste' || fromZone === 'tableau') &&
    toZone === 'foundation'
  ) {
    return 10;
  }
  if (fromZone === 'foundation' && toZone === 'tableau') {
    return -15;
  }
  return 0;
}

export function flipScoreDelta(scoringMode: ScoringMode): number {
  return scoringMode === 'standard' ? 5 : 0;
}

/**
 * Recycle penalty applied when transitioning to `nextStockPasses` (>= 2).
 */
export function recycleScoreDelta(
  drawMode: DrawMode,
  scoringMode: ScoringMode,
  nextStockPasses: number,
): number {
  if (scoringMode !== 'standard') {
    return 0;
  }
  if (drawMode === 1) {
    return nextStockPasses >= 2 ? -100 : 0;
  }
  // Draw Three: free passes 1, 2, 3 -> penalty begins on pass 4+ (3rd recycle).
  return nextStockPasses >= 4 ? -20 : 0;
}

export function timePenaltyDelta(
  scoringMode: ScoringMode,
  timed: boolean,
  timeSeconds: number,
): number {
  if (
    scoringMode === 'standard' &&
    timed &&
    timeSeconds > 0 &&
    timeSeconds % 10 === 0
  ) {
    return -2;
  }
  return 0;
}

export function calculateWinBonus(
  scoringMode: ScoringMode,
  timed: boolean,
  timeSeconds: number,
): number {
  if (scoringMode !== 'standard' || !timed || timeSeconds < 30) {
    return 0;
  }
  return Math.floor(700000 / (timeSeconds | 0)) | 0;
}
