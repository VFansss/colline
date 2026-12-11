import { describe, expect, it } from 'vitest';
import { makeCard } from '../prng';
import {
  canPlaceOnHomeCell,
  canStackOnCascade,
  computeMaxSupermove,
  findHomeCellTarget,
  getMovableRunStart,
  hasAnyLegalMove,
  isSafeAutoMove,
  isValidCascadeSequence,
} from '../rules';
import type { Card } from '../types';

describe('FreeCell rules & supermove formula', () => {
  it('computes classic supermove limits accurately', () => {
    expect(computeMaxSupermove(0, 0, false)).toBe(1);
    expect(computeMaxSupermove(4, 0, false)).toBe(5);
    expect(computeMaxSupermove(0, 1, false)).toBe(2);
    expect(computeMaxSupermove(4, 1, false)).toBe(10);
    expect(computeMaxSupermove(4, 2, false)).toBe(20);
    expect(computeMaxSupermove(4, 3, false)).toBe(40);
    expect(computeMaxSupermove(4, 4, false)).toBe(80);

    // Moving into an empty cascade excludes that destination column from tmp space
    expect(computeMaxSupermove(0, 1, true)).toBe(1);
    expect(computeMaxSupermove(4, 1, true)).toBe(5);
    expect(computeMaxSupermove(4, 2, true)).toBe(10);
    expect(computeMaxSupermove(2, 3, true)).toBe(12);
  });

  it('validates alternating descending runs and locates run start', () => {
    const kS = makeCard(3, 13);
    const qH = makeCard(2, 12);
    const jC = makeCard(0, 11);
    const tenD = makeCard(1, 10);
    const nineD = makeCard(1, 9);

    expect(isValidCascadeSequence([kS, qH, jC, tenD])).toBe(true);
    expect(isValidCascadeSequence([kS, tenD])).toBe(false);
    expect(isValidCascadeSequence([tenD, nineD])).toBe(false);
    expect(isValidCascadeSequence([])).toBe(false);

    expect(getMovableRunStart([])).toBe(-1);
    expect(getMovableRunStart([nineD, kS, qH, jC])).toBe(1);
    expect(getMovableRunStart([kS, qH, jC, tenD])).toBe(0);
    expect(canStackOnCascade(qH, kS)).toBe(true);
    expect(canStackOnCascade(qH, makeCard(2, 13))).toBe(false);
  });

  it('validates HomeCell placement and safe auto-move conditions', () => {
    const aH = makeCard(2, 1);
    const twoH = makeCard(2, 2);
    const threeH = makeCard(2, 3);
    const fourS = makeCard(3, 4);

    const homes: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
    expect(canPlaceOnHomeCell(aH, homes[0])).toBe(true);
    expect(canPlaceOnHomeCell(twoH, homes[0])).toBe(false);
    expect(findHomeCellTarget(aH, homes)).toBe(0);
    expect(isSafeAutoMove(aH, homes)).toBe(true);

    homes[0].push(aH);
    expect(findHomeCellTarget(twoH, homes)).toBe(0);
    expect(isSafeAutoMove(twoH, homes)).toBe(true);

    homes[0].push(twoH);
    // 3H requires both black 2s (Clubs & Spades) already on HomeCells
    expect(isSafeAutoMove(threeH, homes)).toBe(false);

    homes[1].push(makeCard(0, 1), makeCard(0, 2)); // 2C
    expect(isSafeAutoMove(threeH, homes)).toBe(false); // still missing 2S

    homes[2].push(makeCard(3, 1), makeCard(3, 2)); // 2S
    expect(isSafeAutoMove(threeH, homes)).toBe(true);

    // 4S requires both red 3s (Diamonds & Hearts)
    homes[2].push(makeCard(3, 3)); // 3S
    homes[0].push(threeH); // 3H
    expect(isSafeAutoMove(fourS, homes)).toBe(false); // missing 3D
    homes[3].push(makeCard(1, 1), makeCard(1, 2), makeCard(1, 3)); // 3D
    expect(isSafeAutoMove(fourS, homes)).toBe(true);
  });

  it('detects deadlock when no legal move exists vs playable board', () => {
    const lockedFreeCells: [Card, Card, Card, Card] = [
      makeCard(0, 13),
      makeCard(1, 13),
      makeCard(2, 13),
      makeCard(3, 13),
    ];
    const homes: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
    const deadlockCascades: Card[][] = [
      [makeCard(0, 12), makeCard(0, 4)],
      [makeCard(1, 12), makeCard(1, 4)],
      [makeCard(2, 12), makeCard(2, 4)],
      [makeCard(3, 12), makeCard(3, 4)],
      [makeCard(0, 10), makeCard(0, 7)],
      [makeCard(1, 10), makeCard(1, 7)],
      [makeCard(2, 10), makeCard(2, 7)],
      [makeCard(3, 10), makeCard(3, 7)],
    ];

    expect(hasAnyLegalMove(lockedFreeCells, homes, deadlockCascades)).toBe(
      false,
    );

    // Replace one bottom card with an Ace -> playable to HomeCell
    deadlockCascades[7]![1] = makeCard(3, 1);
    expect(hasAnyLegalMove(lockedFreeCells, homes, deadlockCascades)).toBe(
      true,
    );
  });
});
