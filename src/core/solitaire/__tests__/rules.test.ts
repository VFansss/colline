import { describe, expect, it } from 'vitest';
import { makeCard } from '../prng';
import {
  canPlaceOnFoundation,
  canPlaceOnTableau,
  canRecycleStock,
  findTargetFoundation,
  isRedSuit,
  isValidTableauRun,
  maxStockPasses,
} from '../rules';

describe('solitaire rules', () => {
  it('distinguishes red and black suits', () => {
    expect(isRedSuit(0)).toBe(false); // Clubs
    expect(isRedSuit(1)).toBe(true); // Diamonds
    expect(isRedSuit(2)).toBe(true); // Hearts
    expect(isRedSuit(3)).toBe(false); // Spades
  });

  it('validates foundation ascending same-suit placement', () => {
    const aceH = makeCard(2, 1);
    const twoH = makeCard(2, 2);
    const twoD = makeCard(1, 2);

    expect(canPlaceOnFoundation(aceH, [])).toBe(true);
    expect(canPlaceOnFoundation(twoH, [])).toBe(false);
    expect(canPlaceOnFoundation(twoH, [aceH])).toBe(true);
    expect(canPlaceOnFoundation(twoD, [aceH])).toBe(false);
  });

  it('validates tableau alternating-color descending placement and King-only empties', () => {
    const kingS = makeCard(3, 13);
    const queenH = makeCard(2, 12);
    const jackC = makeCard(0, 11);
    const queenS = makeCard(3, 12);

    expect(canPlaceOnTableau(kingS, [])).toBe(true);
    expect(canPlaceOnTableau(queenH, [])).toBe(false);
    expect(canPlaceOnTableau(queenH, [{ card: kingS, faceUp: false }])).toBe(
      false,
    );
    expect(canPlaceOnTableau(queenH, [{ card: kingS, faceUp: true }])).toBe(
      true,
    );
    expect(canPlaceOnTableau(queenS, [{ card: kingS, faceUp: true }])).toBe(
      false,
    );
    expect(canPlaceOnTableau(jackC, [{ card: queenH, faceUp: true }])).toBe(
      true,
    );
  });

  it('validates face-up tableau runs', () => {
    const kS = makeCard(3, 13);
    const qH = makeCard(2, 12);
    const jC = makeCard(0, 11);
    expect(
      isValidTableauRun([
        { card: kS, faceUp: true },
        { card: qH, faceUp: true },
        { card: jC, faceUp: true },
      ]),
    ).toBe(true);
    expect(
      isValidTableauRun([
        { card: kS, faceUp: false },
        { card: qH, faceUp: true },
      ]),
    ).toBe(false);
    expect(isValidTableauRun([])).toBe(false);
  });

  it('finds matching foundation or empty slot for Aces', () => {
    const foundations = [
      [makeCard(0, 1)],
      [],
      [makeCard(2, 1)],
      [],
    ] as const;

    expect(findTargetFoundation(makeCard(2, 2), foundations)).toBe(2);
    expect(findTargetFoundation(makeCard(1, 1), foundations)).toBe(1);
    expect(findTargetFoundation(makeCard(1, 2), foundations)).toBe(-1);
  });

  it('enforces Vegas pass limits and infinite passes for Standard/None', () => {
    expect(maxStockPasses(1, 'vegas')).toBe(1);
    expect(maxStockPasses(3, 'vegas')).toBe(3);
    expect(maxStockPasses(1, 'standard')).toBe(Number.POSITIVE_INFINITY);
    expect(maxStockPasses(3, 'none')).toBe(Number.POSITIVE_INFINITY);

    expect(canRecycleStock(1, 'vegas', 1)).toBe(false);
    expect(canRecycleStock(3, 'vegas', 1)).toBe(true);
    expect(canRecycleStock(3, 'vegas', 2)).toBe(true);
    expect(canRecycleStock(3, 'vegas', 3)).toBe(false);
    expect(canRecycleStock(1, 'standard', 10)).toBe(true);
  });
});
