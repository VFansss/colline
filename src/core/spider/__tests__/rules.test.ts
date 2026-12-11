import { describe, expect, it } from 'vitest';
import { makeSpiderCard } from '../prng';
import {
  canDealStockRow,
  canDropRun,
  findAvailableHints,
  findBestAutoMoveTarget,
  findCompletedRunStart,
  getLongestMovableRunStart,
  isMovableRun,
} from '../rules';
import type { Rank, SpiderTableauCard, Suit } from '../types';

let uidSeq = 0;
function up(suit: Suit, rank: Rank): SpiderTableauCard {
  return { card: makeSpiderCard(uidSeq++, suit, rank), faceUp: true };
}
function down(suit: Suit, rank: Rank): SpiderTableauCard {
  return { card: makeSpiderCard(uidSeq++, suit, rank), faceUp: false };
}

describe('Spider Rules', () => {
  it('validates same-suit descending movable runs and rejects mixed-suit or face-down runs', () => {
    const col: SpiderTableauCard[] = [
      down(3, 10),
      up(2, 9),
      up(3, 8),
      up(3, 7),
      up(3, 6),
    ];

    expect(isMovableRun(col, -1)).toBe(false);
    expect(isMovableRun(col, 0)).toBe(false); // face-down
    expect(isMovableRun(col, 1)).toBe(false); // 9H -> 8S mixed suit
    expect(isMovableRun(col, 2)).toBe(true); // 8S, 7S, 6S
    expect(isMovableRun(col, 3)).toBe(true); // 7S, 6S
    expect(isMovableRun(col, 4)).toBe(true); // 6S
    expect(isMovableRun(col, 5)).toBe(false);
    expect(getLongestMovableRunStart(col)).toBe(2);
    expect(getLongestMovableRunStart([])).toBe(-1);
    expect(getLongestMovableRunStart([down(3, 5)])).toBe(-1);
  });

  it('allows dropping onto any suit rank N+1 or onto any empty column', () => {
    const run = [up(3, 6), up(3, 5)];
    expect(canDropRun(run, [])).toBe(true); // any card/run allowed on empty column
    expect(canDropRun(run, [up(2, 7)])).toBe(true); // off-suit N+1 allowed
    expect(canDropRun(run, [up(3, 7)])).toBe(true); // same-suit N+1 allowed
    expect(canDropRun(run, [down(3, 7)])).toBe(false); // face-down target invalid
    expect(canDropRun(run, [up(3, 8)])).toBe(false); // wrong rank
    expect(canDropRun([], [up(3, 7)])).toBe(false);
  });

  it('detects complete K..A same-suit runs at bottom of a column', () => {
    const complete: SpiderTableauCard[] = [down(3, 4)];
    for (let r = 13; r >= 1; r--) {
      complete.push(up(3, r as Rank));
    }
    expect(findCompletedRunStart(complete)).toBe(1);

    const mixedSuit = complete.map((c, idx) =>
      idx === 5 ? up(2, c.card.rank) : c,
    );
    expect(findCompletedRunStart(mixedSuit)).toBe(-1);

    const incomplete = complete.slice(0, 12);
    expect(findCompletedRunStart(incomplete)).toBe(-1);
  });

  it('enforces stock deal eligibility (no empty columns and >= 10 stock cards)', () => {
    const fullTableau = Array.from({ length: 10 }, () => [up(3, 5)]);
    const stock10 = Array.from({ length: 10 }, (_, i) =>
      makeSpiderCard(i, 3, ((i % 13) + 1) as Rank),
    );
    expect(canDealStockRow(fullTableau, stock10)).toBe('ok');

    const withEmptyCol = fullTableau.map((c, idx) => (idx === 4 ? [] : c));
    expect(canDealStockRow(withEmptyCol, stock10)).toBe('empty_column');

    expect(canDealStockRow(fullTableau, stock10.slice(0, 9))).toBe(
      'empty_stock',
    );
  });

  it('ranks same-suit and completion hints ahead of off-suit and skips no-op empty-col moves', () => {
    const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);
    tableau[0] = [up(3, 9)]; // single card column -> should NOT suggest moving to empty col 9
    tableau[1] = [down(3, 5), up(3, 8)]; // 8S can move onto 9S (same suit)
    tableau[2] = [up(2, 9)]; // 9H -> off-suit option for 8S
    tableau[3] = [up(0, 2)];
    tableau[4] = [up(0, 4)];
    tableau[5] = [up(0, 6)];
    tableau[6] = [up(1, 2)];
    tableau[7] = [up(1, 4)];
    tableau[8] = [up(1, 6)];
    // col 9 left empty

    const hints = findAvailableHints(tableau, []);
    expect(hints.length).toBeGreaterThan(0);
    expect(hints[0]).toMatchObject({
      kind: 'move',
      fromCol: 1,
      cardIndex: 1,
      toCol: 0,
    });
    expect(
      hints.some(
        (h) => h.kind === 'move' && h.fromCol === 0 && h.toCol === 9,
      ),
    ).toBe(false);
    expect(findBestAutoMoveTarget(tableau, 1, 1)).toBe(0);
  });

  it('suggests dealing from stock only when no tableau moves exist', () => {
    const tableau: SpiderTableauCard[][] = [
      [up(3, 1)],
      [up(3, 3)],
      [up(3, 5)],
      [up(3, 7)],
      [up(3, 9)],
      [up(3, 11)],
      [up(3, 13)],
      [up(2, 1)],
      [up(2, 3)],
      [up(2, 5)],
    ];
    const stock10 = Array.from({ length: 10 }, (_, i) =>
      makeSpiderCard(i, 3, 2),
    );
    expect(findAvailableHints(tableau, stock10)).toEqual([{ kind: 'deal' }]);
    expect(findAvailableHints(tableau, [])).toEqual([]);
  });
});
