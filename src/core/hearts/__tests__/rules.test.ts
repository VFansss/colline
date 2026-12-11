import { describe, expect, it } from 'vitest';
import {
  QUEEN_OF_SPADES_ID,
  TWO_OF_CLUBS_ID,
  computeHandFinalScores,
  determineGameWinners,
  getLegalCards,
  getPassDirection,
  getPassTarget,
  makeCard,
  resolveTrickWinner,
  validatePlay,
  type PlayedCard,
} from '../index';

describe('Hearts Rules', () => {
  it('cycles pass directions Left -> Right -> Across -> Hold every 4 hands', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(getPassDirection)).toEqual([
      'left',
      'right',
      'across',
      'hold',
      'left',
      'right',
      'across',
      'hold',
    ]);
  });

  it('maps pass targets around clockwise seats (0=South, 1=West, 2=North, 3=East)', () => {
    expect(getPassTarget(0, 'left')).toBe(1);
    expect(getPassTarget(3, 'left')).toBe(0);
    expect(getPassTarget(0, 'right')).toBe(3);
    expect(getPassTarget(1, 'right')).toBe(0);
    expect(getPassTarget(0, 'across')).toBe(2);
    expect(getPassTarget(1, 'across')).toBe(3);
    expect(getPassTarget(2, 'hold')).toBe(2);
  });

  it('forces 2 of Clubs as the opening lead of trick 1', () => {
    const hand = [
      makeCard(0, 2),
      makeCard(0, 10),
      makeCard(1, 5),
      makeCard(3, 12),
    ];
    const legal = getLegalCards(hand, [], 0, false);
    expect(legal.map((c) => c.id)).toEqual([TWO_OF_CLUBS_ID]);

    const bad = validatePlay(hand, makeCard(0, 10).id, [], 0, false);
    expect(bad).toEqual({ ok: false, error: 'must_lead_two_clubs' });

    const good = validatePlay(hand, TWO_OF_CLUBS_ID, [], 0, false);
    expect(good.ok).toBe(true);
  });

  it('enforces following suit when holding cards of the led suit', () => {
    const hand = [makeCard(0, 9), makeCard(1, 1), makeCard(2, 13)];
    const trick: PlayedCard[] = [{ seat: 1, card: makeCard(0, 2) }];

    expect(getLegalCards(hand, trick, 0, false).map((c) => c.id)).toEqual([
      makeCard(0, 9).id,
    ]);
    expect(validatePlay(hand, makeCard(1, 1).id, trick, 0, false)).toEqual({
      ok: false,
      error: 'must_follow_suit',
    });
  });

  it('forbids Hearts and Q♠ on trick 1 when void in Clubs unless holding only penalty cards', () => {
    const mixedHand = [
      makeCard(1, 7),
      makeCard(2, 1),
      makeCard(3, 12), // Q♠
    ];
    const trick1: PlayedCard[] = [{ seat: 1, card: makeCard(0, 2) }];
    expect(getLegalCards(mixedHand, trick1, 0, false).map((c) => c.id)).toEqual([
      makeCard(1, 7).id,
    ]);
    expect(validatePlay(mixedHand, QUEEN_OF_SPADES_ID, trick1, 0, false)).toEqual({
      ok: false,
      error: 'no_points_first_trick',
    });

    // Edge case: void in Clubs and ONLY penalty cards in hand
    const allPenalty = [makeCard(2, 5), makeCard(2, 13), makeCard(3, 12)];
    expect(getLegalCards(allPenalty, trick1, 0, false)).toHaveLength(3);
  });

  it('forbids leading Hearts before Hearts are broken unless holding only Hearts', () => {
    const mixed = [makeCard(1, 4), makeCard(2, 10), makeCard(3, 12)];
    expect(getLegalCards(mixed, [], 2, false).map((c) => c.id)).toEqual([
      makeCard(1, 4).id,
      QUEEN_OF_SPADES_ID,
    ]);
    expect(validatePlay(mixed, makeCard(2, 10).id, [], 2, false)).toEqual({
      ok: false,
      error: 'hearts_not_broken',
    });

    // Once Hearts are broken, leading Hearts is allowed
    expect(getLegalCards(mixed, [], 2, true)).toHaveLength(3);

    // Edge case: only Hearts left -> allowed to lead even if unbroken
    const onlyHearts = [makeCard(2, 3), makeCard(2, 9)];
    expect(getLegalCards(onlyHearts, [], 3, false)).toHaveLength(2);
  });

  it('resolves trick winner using Ace-high led suit only and totals penalty points', () => {
    const trick: PlayedCard[] = [
      { seat: 1, card: makeCard(3, 10) }, // lead 10♠
      { seat: 2, card: makeCard(3, 1) }, // A♠ wins
      { seat: 3, card: makeCard(3, 12) }, // Q♠ (+13)
      { seat: 0, card: makeCard(2, 1) }, // A♥ off-suit (+1, cannot win)
    ];
    expect(resolveTrickWinner(trick)).toEqual({ winner: 2, points: 14 });
  });

  it('applies Shooting the Moon (26 -> 0 to shooter, +26 to others) and picks lowest total winner', () => {
    expect(computeHandFinalScores([0, 26, 0, 0])).toEqual({
      scores: [26, 0, 26, 26],
      moonShooter: 1,
    });
    expect(computeHandFinalScores([10, 13, 3, 0])).toEqual({
      scores: [10, 13, 3, 0],
      moonShooter: null,
    });

    expect(determineGameWinners([85, 102, 74, 99])).toEqual([2]);
    expect(determineGameWinners([64, 104, 64, 110])).toEqual([0, 2]);
  });
});
