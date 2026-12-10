import { describe, expect, it } from 'vitest';
import { SolitaireEngine, makeCard } from '../../../core/solitaire';
import {
  computeColX,
  computeGap,
  computeTableLayout,
  findBestDropTarget,
  hitTestTable,
} from '../layout';

describe('solitaire table layout', () => {
  it('matches measured reference column x positions across desktop widths', () => {
    expect(computeGap(585)).toBe(11);
    expect([0, 1, 2, 3, 4, 5, 6].map((c) => computeColX(c, 11))).toEqual([
      11, 93, 175, 257, 339, 421, 503,
    ]);

    expect(computeGap(734)).toBe(29);
    expect([0, 1, 2, 3, 4, 5, 6].map((c) => computeColX(c, 29))).toEqual([
      29, 129, 229, 329, 429, 529, 629,
    ]);

    expect(computeGap(884)).toBe(48);
    expect([0, 1, 2, 3, 4, 5, 6].map((c) => computeColX(c, 48))).toEqual([
      48, 167, 286, 405, 524, 643, 762,
    ]);

    // Narrow clamp at 11
    expect(computeGap(390)).toBe(11);
  });

  it('computes initial deal rects matching 585x367 measured geometry', () => {
    const engine = new SolitaireEngine({}, 1);
    const layout = computeTableLayout(585, 367, engine.getState());

    expect(layout.stock.baseRect).toEqual({ x: 11, y: 5, w: 71, h: 96 });
    expect(layout.stock.stackSteps).toBe(2); // 24 cards -> 2 steps
    expect(layout.stock.topRect).toEqual({ x: 15, y: 7, w: 71, h: 96 });

    expect(layout.foundations.map((f) => f.baseRect.x)).toEqual([
      257, 339, 421, 503,
    ]);
    expect(layout.tableau[6].cards.map((c) => c.rect.y)).toEqual([
      107, 110, 113, 116, 119, 122, 125,
    ]);
  });

  it('computes Draw-3 waste fan (+14, +1) and Tableau dy_up (15px)', () => {
    const engine = new SolitaireEngine({ drawMode: 3 }, 1);
    engine.clickStock(); // draw 3 to waste
    let layout = computeTableLayout(585, 367, engine.getState());
    expect(layout.waste.visibleCards.map((v) => v.rect.x)).toEqual([
      93, 107, 121,
    ]);
    expect(layout.waste.visibleCards.map((v) => v.rect.y)).toEqual([5, 6, 7]);

    // Exhaust 8 clicks = 24 cards: 21 hidden -> 2 under-steps (93,5) and (95,6), then fan at (97,7), (111,8), (125,9).
    for (let i = 0; i < 7; i++) {
      engine.clickStock();
    }
    layout = computeTableLayout(585, 367, engine.getState());
    expect(layout.waste.underStackRects.map((r) => [r.x, r.y])).toEqual([
      [93, 5],
      [95, 6],
    ]);
    expect(layout.waste.visibleCards.map((v) => [v.rect.x, v.rect.y])).toEqual([
      [97, 7],
      [111, 8],
      [125, 9],
    ]);
  });

  it('hit-tests front-most tableau card and finds max-overlap legal drop target', () => {
    const engine = new SolitaireEngine({}, 1);
    const raw = engine as unknown as {
      waste: ReturnType<typeof makeCard>[];
      wasteVisibleCount: number;
      tableau: Array<Array<{ card: ReturnType<typeof makeCard>; faceUp: boolean }>>;
    };
    raw.waste = [makeCard(2, 12)]; // Q Hearts
    raw.wasteVisibleCount = 1;
    raw.tableau = [
      [{ card: makeCard(3, 13), faceUp: true }], // K Spades
      [{ card: makeCard(0, 13), faceUp: true }], // K Clubs
      [],
      [],
      [],
      [],
      [],
    ];
    const st = engine.getState();
    const layout = computeTableLayout(585, 367, st);

    const hit = hitTestTable(layout, st, 15, 115);
    expect(hit).toMatchObject({ zone: 'tableau', index: 0, cardIndex: 0 });

    // Drag Q Hearts overlapping mostly col 1 (x=93) and slightly col 0 (x=11..81)
    const match = findBestDropTarget(
      layout,
      { x: 65, y: 110, w: 71, h: 96 },
      { zone: 'waste' },
      1,
      (f, t) => engine.canMoveCards(f, t),
    );
    expect(match?.target).toEqual({ zone: 'tableau', index: 1 });
  });
});
