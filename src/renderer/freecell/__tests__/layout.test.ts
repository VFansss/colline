import { describe, expect, it } from 'vitest';
import { FreecellEngine, makeCard, type Card } from '../../../core/freecell';
import {
  CASCADE_DEFAULT_DY,
  CASCADE_MIN_DY,
  CASCADE_TOP_Y,
  FREECELL_DEFAULT_H,
  FREECELL_DEFAULT_W,
  computeCascadeColX,
  computeCascadeDy,
  computeTableLayout,
  findBestDropTarget,
  hitTestTable,
} from '../layout';

describe('FreeCell table layout', () => {
  it('matches measured 624x421 reference geometry to the pixel', () => {
    const engine = new FreecellEngine({}, 1);
    const layout = computeTableLayout(
      FREECELL_DEFAULT_W,
      FREECELL_DEFAULT_H,
      engine.getState(),
    );

    expect(layout.freeCells.map((r) => [r.x, r.y, r.w, r.h])).toEqual([
      [0, 0, 71, 96],
      [71, 0, 71, 96],
      [142, 0, 71, 96],
      [213, 0, 71, 96],
    ]);

    expect(layout.homeCells.map((r) => [r.x, r.y, r.w, r.h])).toEqual([
      [340, 0, 71, 96],
      [411, 0, 71, 96],
      [482, 0, 71, 96],
      [553, 0, 71, 96],
    ]);

    expect(layout.kingBox).toEqual({ x: 293, y: 18, w: 38, h: 38 });

    expect(layout.colXs).toEqual([6, 83, 160, 237, 315, 392, 469, 546]);
    expect(layout.cascades[0].dy).toBe(CASCADE_DEFAULT_DY);
    expect(layout.cascades[0].cards.map((c) => c.rect.y)).toEqual([
      106, 124, 142, 160, 178, 196, 214,
    ]);
  });

  it('scales wide tables while anchoring free cells left, home cells right, and king centered', () => {
    const engine = new FreecellEngine({}, 1);
    const layout800 = computeTableLayout(800, 540, engine.getState());

    expect(layout800.freeCells.map((r) => r.x)).toEqual([0, 71, 142, 213]);
    expect(layout800.homeCells.map((r) => r.x)).toEqual([516, 587, 658, 729]);
    expect(layout800.kingBox.x).toBe(381);

    const xs = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => computeCascadeColX(800, c));
    expect(layout800.colXs).toEqual(xs);
    expect(xs[0]).toBeGreaterThan(20);
    expect(xs[7]! + 71).toBeLessThan(800 - 20);
  });

  it('compresses vertical spacing dynamically for tall cascades without overlapping bottom edge', () => {
    const dy16 = computeCascadeDy(16, FREECELL_DEFAULT_H);
    expect(dy16).toBeLessThan(CASCADE_DEFAULT_DY);
    expect(dy16).toBeGreaterThanOrEqual(CASCADE_MIN_DY);
    expect(CASCADE_TOP_Y + 15 * dy16 + 96).toBeLessThanOrEqual(
      FREECELL_DEFAULT_H - 4,
    );

    const dyTiny = computeCascadeDy(30, FREECELL_DEFAULT_H);
    expect(dyTiny).toBe(CASCADE_MIN_DY);
  });

  it('hit-tests front-most cascade cards, empty cascades, and finds max-overlap drop targets', () => {
    const engine = new FreecellEngine({}, 1);
    const raw = engine as unknown as {
      freeCells: [Card | null, Card | null, Card | null, Card | null];
      cascades: Card[][];
    };
    raw.freeCells = [makeCard(2, 12), null, null, null]; // Q Hearts in FC0
    raw.cascades = [
      [makeCard(3, 13)], // K Spades
      [makeCard(0, 13)], // K Clubs
      [],
      [],
      [],
      [],
      [],
      [],
    ];
    const st = engine.getState();
    const layout = computeTableLayout(FREECELL_DEFAULT_W, FREECELL_DEFAULT_H, st);

    // Hit FC0
    expect(hitTestTable(layout, st, 20, 20)).toMatchObject({
      zone: 'freecell',
      index: 0,
      card: makeCard(2, 12),
    });

    // Hit empty cascade 2
    expect(hitTestTable(layout, st, 175, 130)).toMatchObject({
      zone: 'cascade',
      index: 2,
      cardIndex: -1,
      card: null,
    });

    // Drag Q Hearts overlapping mostly cascade 1 (x=83) over cascade 0 (x=6..76)
    const match = findBestDropTarget(
      layout,
      { x: 55, y: 108, w: 71, h: 96 },
      { zone: 'freecell', index: 0 },
      1,
      (f, t) => engine.canMove(f, t, 1).ok,
    );
    expect(match?.target).toEqual({ zone: 'cascade', index: 1 });
  });
});
