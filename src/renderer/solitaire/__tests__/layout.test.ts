import { describe, expect, it } from 'vitest';
import { SolitaireEngine, makeCard } from '../../../core/solitaire';
import {
  computeColX,
  computeGap,
  computeTableLayout,
  findBestDropTarget,
  hitTestTable,
  resolveWasteRenderLayout,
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

  it('reveals the underlying waste card and matching under-stack during active waste drag', () => {
    const engine = new SolitaireEngine({ drawMode: 1 }, 1);
    const raw = engine as unknown as {
      waste: ReturnType<typeof makeCard>[];
      wasteVisibleCount: number;
    };

    const makeSeq = (count: number) =>
      Array.from({ length: count }, (_, i) => makeCard(0, ((i % 13) + 1) as 1));

    // Non-dragging returns layout.waste untouched
    raw.waste = makeSeq(2);
    raw.wasteVisibleCount = 1;
    let layout = computeTableLayout(585, 367, engine.getState());
    expect(resolveWasteRenderLayout(layout.waste, raw.waste, false)).toBe(
      layout.waste,
    );

    // Draw 1 with 1 card dragging -> empty waste render
    raw.waste = makeSeq(1);
    raw.wasteVisibleCount = 1;
    layout = computeTableLayout(585, 367, engine.getState());
    let view = resolveWasteRenderLayout(layout.waste, raw.waste, true);
    expect(view.visibleCards).toHaveLength(0);
    expect(view.underStackRects).toHaveLength(0);

    // Draw 1 with 2 cards [c0, c1] dragging -> c0 at baseRect, no under-steps
    raw.waste = makeSeq(2);
    raw.wasteVisibleCount = 1;
    layout = computeTableLayout(585, 367, engine.getState());
    view = resolveWasteRenderLayout(layout.waste, raw.waste, true);
    expect(view.underStackRects).toHaveLength(0);
    expect(view.visibleCards).toHaveLength(1);
    expect(view.visibleCards[0]!.card).toEqual(raw.waste[0]);
    expect(view.visibleCards[0]!.rect).toEqual(layout.waste.baseRect);

    // Draw 1 with 12 cards -> remainingHidden = 10 -> 0 under-steps, c10 at baseRect
    raw.waste = makeSeq(12);
    raw.wasteVisibleCount = 1;
    layout = computeTableLayout(585, 367, engine.getState());
    view = resolveWasteRenderLayout(layout.waste, raw.waste, true);
    expect(view.underStackRects).toHaveLength(0);
    expect(view.visibleCards).toHaveLength(1);
    expect(view.visibleCards[0]!.card).toEqual(raw.waste[10]);
    expect(view.visibleCards[0]!.rect).toEqual(layout.waste.baseRect);

    // Draw 1 with 13 cards -> remainingHidden = 11 -> 1 under-step, c11 at (baseX+2, baseY+1), matching post-drop layout
    raw.waste = makeSeq(13);
    raw.wasteVisibleCount = 1;
    layout = computeTableLayout(585, 367, engine.getState());
    view = resolveWasteRenderLayout(layout.waste, raw.waste, true);
    raw.waste = raw.waste.slice(0, -1);
    const postDropLayout = computeTableLayout(585, 367, engine.getState());
    expect(view).toEqual(postDropLayout.waste);

    // Draw 3 with 6 cards (visCount=3) dragging top -> keeps c3, c4 fanned at original coords
    const engine3 = new SolitaireEngine({ drawMode: 3 }, 1);
    const raw3 = engine3 as unknown as {
      waste: ReturnType<typeof makeCard>[];
      wasteVisibleCount: number;
    };
    raw3.waste = [
      makeCard(0, 1),
      makeCard(0, 2),
      makeCard(0, 3),
      makeCard(1, 1),
      makeCard(1, 2),
      makeCard(1, 3),
    ];
    raw3.wasteVisibleCount = 3;
    layout = computeTableLayout(585, 367, engine3.getState());
    view = resolveWasteRenderLayout(layout.waste, raw3.waste, true);
    expect(view.visibleCards.map((vc) => vc.card.id)).toEqual([
      raw3.waste[3]!.id,
      raw3.waste[4]!.id,
    ]);
    expect(view.visibleCards.map((vc) => vc.rect)).toEqual([
      layout.waste.visibleCards[0]!.rect,
      layout.waste.visibleCards[1]!.rect,
    ]);
    expect(view.visibleCards[1]!.isTop).toBe(true);

    // Draw 3 after top 2 played (visCount=1, top is c3) dragging c3 -> reveals c2 at baseRect
    raw3.waste = raw3.waste.slice(0, 4);
    raw3.wasteVisibleCount = 1;
    layout = computeTableLayout(585, 367, engine3.getState());
    view = resolveWasteRenderLayout(layout.waste, raw3.waste, true);
    expect(view.visibleCards).toHaveLength(1);
    expect(view.visibleCards[0]!.card.id).toBe(raw3.waste[2]!.id);
    expect(view.visibleCards[0]!.rect).toEqual(layout.waste.baseRect);
  });

  it('hit-tests partial intermediate tableau cards and non-empty foundations', () => {
    const engine = new SolitaireEngine({ drawMode: 1 }, 1);
    const raw = engine as unknown as {
      foundations: [
        ReturnType<typeof makeCard>[],
        ReturnType<typeof makeCard>[],
        ReturnType<typeof makeCard>[],
        ReturnType<typeof makeCard>[],
      ];
      tableau: Array<Array<{ card: ReturnType<typeof makeCard>; faceUp: boolean }>>;
    };
    raw.foundations = [[makeCard(0, 1), makeCard(0, 2)], [], [], []];
    raw.tableau = [
      [
        { card: makeCard(3, 9), faceUp: true },
        { card: makeCard(2, 8), faceUp: true },
        { card: makeCard(0, 7), faceUp: true },
        { card: makeCard(1, 6), faceUp: true },
      ],
      [],
      [],
      [],
      [],
      [],
      [],
    ];

    const st = engine.getState();
    const layout = computeTableLayout(585, 367, st);
    const card7Rect = layout.tableau[0].cards[2]!.rect;
    const hitTab = hitTestTable(layout, st, card7Rect.x + 10, card7Rect.y + 5);
    expect(hitTab).toMatchObject({
      zone: 'tableau',
      index: 0,
      cardIndex: 2,
      faceUp: true,
      isTop: false,
    });

    const fRect = layout.foundations[0].topRect;
    const hitFoundation = hitTestTable(layout, st, fRect.x + 10, fRect.y + 10);
    expect(hitFoundation).toMatchObject({
      zone: 'foundation',
      index: 0,
      card: makeCard(0, 2),
    });
  });
});
