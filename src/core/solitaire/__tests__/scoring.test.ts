import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../engine';
import {
  calculateWinBonus,
  clampScore,
  flipScoreDelta,
  initialDealScore,
  moveScoreDelta,
  recycleScoreDelta,
  timePenaltyDelta,
} from '../scoring';

describe('solitaire scoring', () => {
  it('computes Standard move, flip, and clamped score deltas', () => {
    expect(moveScoreDelta('waste', 'tableau', 'standard')).toBe(5);
    expect(moveScoreDelta('waste', 'foundation', 'standard')).toBe(10);
    expect(moveScoreDelta('tableau', 'foundation', 'standard')).toBe(10);
    expect(moveScoreDelta('foundation', 'tableau', 'standard')).toBe(-15);
    expect(moveScoreDelta('tableau', 'tableau', 'standard')).toBe(0);
    expect(flipScoreDelta('standard')).toBe(5);
    expect(clampScore(-10, 'standard')).toBe(0);
  });

  it('computes Standard recycle penalties for Draw 1 and Draw 3', () => {
    expect(recycleScoreDelta(1, 'standard', 2)).toBe(-100);
    expect(recycleScoreDelta(1, 'standard', 3)).toBe(-100);
    expect(recycleScoreDelta(3, 'standard', 2)).toBe(0);
    expect(recycleScoreDelta(3, 'standard', 3)).toBe(0);
    expect(recycleScoreDelta(3, 'standard', 4)).toBe(-20);
    expect(recycleScoreDelta(3, 'standard', 5)).toBe(-20);
  });

  it('computes timed penalties and win bonus', () => {
    expect(timePenaltyDelta('standard', true, 0)).toBe(0);
    expect(timePenaltyDelta('standard', true, 9)).toBe(0);
    expect(timePenaltyDelta('standard', true, 10)).toBe(-2);
    expect(timePenaltyDelta('standard', false, 10)).toBe(0);
    expect(timePenaltyDelta('vegas', true, 10)).toBe(0);

    expect(calculateWinBonus('standard', true, 29)).toBe(0);
    expect(calculateWinBonus('standard', true, 30)).toBe(
      Math.floor(700000 / 30),
    );
    expect(calculateWinBonus('standard', true, 70)).toBe(10000);
    expect(calculateWinBonus('standard', false, 70)).toBe(0);
    expect(calculateWinBonus('vegas', true, 70)).toBe(0);
  });

  it('computes Vegas non-clamped scoring and cumulative initial deals', () => {
    const vegasOpts = {
      ...DEFAULT_OPTIONS,
      scoringMode: 'vegas' as const,
      cumulativeScore: true,
    };
    expect(initialDealScore(vegasOpts, 0, false)).toBe(-52);
    expect(initialDealScore(vegasOpts, 18, true)).toBe(-34);
    expect(initialDealScore({ ...vegasOpts, cumulativeScore: false }, 18, true)).toBe(-52);

    expect(moveScoreDelta('tableau', 'foundation', 'vegas')).toBe(5);
    expect(moveScoreDelta('waste', 'foundation', 'vegas')).toBe(5);
    expect(moveScoreDelta('foundation', 'tableau', 'vegas')).toBe(-5);
    expect(moveScoreDelta('waste', 'tableau', 'vegas')).toBe(0);
    expect(flipScoreDelta('vegas')).toBe(0);
    expect(clampScore(-52, 'vegas')).toBe(-52);
  });

  it('keeps None scoring always zero', () => {
    expect(moveScoreDelta('tableau', 'foundation', 'none')).toBe(0);
    expect(flipScoreDelta('none')).toBe(0);
    expect(recycleScoreDelta(1, 'none', 2)).toBe(0);
    expect(clampScore(99, 'none')).toBe(0);
  });
});
