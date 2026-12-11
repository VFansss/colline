import { describe, expect, it } from 'vitest';
import { SolitaireEngine } from '../engine';
import { makeCard } from '../prng';
import type { Card } from '../types';

function setInternalBoard(
  engine: SolitaireEngine,
  patch: {
    stock?: Card[];
    waste?: Card[];
    wasteVisibleCount?: number;
    foundations?: [Card[], Card[], Card[], Card[]];
    tableau?: Array<Array<{ card: Card; faceUp: boolean }>>;
  },
): void {
  // Use TypeScript index access on runtime instance strictly inside unit tests to build deterministic scenarios.
  const raw = engine as unknown as {
    stock: Card[];
    waste: Card[];
    wasteVisibleCount: number;
    foundations: [Card[], Card[], Card[], Card[]];
    tableau: Array<Array<{ card: Card; faceUp: boolean }>>;
  };
  if (patch.stock) raw.stock = patch.stock;
  if (patch.waste) raw.waste = patch.waste;
  if (patch.wasteVisibleCount !== undefined) {
    raw.wasteVisibleCount = patch.wasteVisibleCount;
  }
  if (patch.foundations) raw.foundations = patch.foundations;
  if (patch.tableau) raw.tableau = patch.tableau;
}

describe('SolitaireEngine', () => {
  it('deals 28 tableau cards and 24 stock cards with timer at 0', () => {
    const engine = new SolitaireEngine({}, 42);
    const st = engine.getState();

    expect(st.stock).toHaveLength(24);
    expect(st.waste).toHaveLength(0);
    expect(st.foundations.every((f) => f.length === 0)).toBe(true);
    for (let col = 0; col < 7; col++) {
      const pile = st.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6];
      expect(pile).toHaveLength(col + 1);
      for (let i = 0; i < pile.length; i++) {
        expect(pile[i]!.faceUp).toBe(i === pile.length - 1);
      }
    }
    expect(st.score).toBe(0);
    expect(st.timeSeconds).toBe(0);
    expect(st.started).toBe(false);
    expect(st.canUndo).toBe(false);
  });

  it('handles Draw-3 stock fan counts and shrinking as top cards are played', () => {
    const engine = new SolitaireEngine({ drawMode: 3 }, 1);
    setInternalBoard(engine, {
      stock: [
        makeCard(0, 10),
        makeCard(3, 1),
        makeCard(2, 1),
        makeCard(1, 1),
      ],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [[], [], [], [], [], [], []],
    });

    expect(engine.clickStock()).toBe(true);
    let st = engine.getState();
    expect(st.waste).toHaveLength(3);
    expect(st.wasteVisibleCount).toBe(3);

    // Top waste card is Ace of Spades (pushed 3rd) -> move to foundation 0
    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true);
    st = engine.getState();
    expect(st.waste).toHaveLength(2);
    expect(st.wasteVisibleCount).toBe(2);

    // Next waste top is Ace of Hearts -> move to foundation 1
    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true);
    st = engine.getState();
    expect(st.waste).toHaveLength(1);
    expect(st.wasteVisibleCount).toBe(1);
  });

  it('does not auto-flip tableau cards and clears undo when manually flipped', () => {
    const engine = new SolitaireEngine({ scoringMode: 'standard' }, 1);
    setInternalBoard(engine, {
      stock: [],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [
        [],
        [
          { card: makeCard(0, 9), faceUp: false },
          { card: makeCard(2, 1), faceUp: true },
        ],
        [],
        [],
        [],
        [],
        [],
      ],
    });

    expect(engine.autoMoveToFoundation({ zone: 'tableau', index: 1 })).toBe(
      true,
    );
    let st = engine.getState();
    expect(st.tableau[1]).toHaveLength(1);
    expect(st.tableau[1][0]!.faceUp).toBe(false);
    expect(st.canUndo).toBe(true);
    expect(st.score).toBe(10);

    expect(engine.flipTableauTop(1)).toBe(true);
    st = engine.getState();
    expect(st.tableau[1][0]!.faceUp).toBe(true);
    expect(st.score).toBe(15);
    expect(st.canUndo).toBe(false);
    expect(engine.undo()).toBe(false);
  });

  it('supports single-level undo while preserving elapsed seconds and penalties', () => {
    const engine = new SolitaireEngine(
      { drawMode: 1, scoringMode: 'standard', timed: true },
      1,
    );
    setInternalBoard(engine, {
      stock: [],
      waste: [makeCard(0, 1)],
      wasteVisibleCount: 1,
      foundations: [[], [], [], []],
      tableau: [[], [], [], [], [], [], []],
    });

    expect(engine.tickSecond()).toBe(false); // not started yet
    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true);
    expect(engine.getState().score).toBe(10);

    for (let s = 0; s < 10; s++) {
      expect(engine.tickSecond()).toBe(true);
    }
    expect(engine.getState().timeSeconds).toBe(10);
    expect(engine.getState().score).toBe(8); // 10 - 2 penalty at 10s

    expect(engine.undo()).toBe(true);
    const after = engine.getState();
    expect(after.waste).toHaveLength(1);
    expect(after.foundations[0]).toHaveLength(0);
    expect(after.timeSeconds).toBe(10);
    expect(after.score).toBe(0); // restored pre-move 0 minus 2 clamped >= 0
    expect(after.canUndo).toBe(false);
    expect(engine.undo()).toBe(false);
  });

  it('enforces Vegas stock pass limits and cumulative scoring across deals', () => {
    const engine = new SolitaireEngine(
      { drawMode: 1, scoringMode: 'vegas', cumulativeScore: true },
      10,
    );
    expect(engine.getState().score).toBe(-52);

    // Exhaust 24 stock cards in Draw 1
    for (let i = 0; i < 24; i++) {
      expect(engine.clickStock()).toBe(true);
    }
    expect(engine.getState().stock).toHaveLength(0);
    expect(engine.clickStock()).toBe(false); // pass limit = 1

    // Place one card onto foundation -> +$5 -> -$47
    setInternalBoard(engine, {
      waste: [makeCard(3, 1)],
      wasteVisibleCount: 1,
    });
    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true);
    expect(engine.getState().score).toBe(-47);

    // New deal with cumulativeScore=true -> -47 - 52 = -99
    engine.deal(11);
    expect(engine.getState().score).toBe(-99);

    // Switch Draw Mode to Draw 3 (re-deals AND preserves cumulative chain since still Vegas!)
    const res = engine.applyOptions({
      ...engine.getState().options,
      drawMode: 3,
    });
    expect(res.redealt).toBe(true);
    expect(engine.getState().score).toBe(-151);

    // Draw 3 allows 3 passes (8 clicks per pass * 3 passes + 2 recycles)
    for (let pass = 0; pass < 3; pass++) {
      for (let k = 0; k < 8; k++) {
        expect(engine.clickStock()).toBe(true);
      }
      if (pass < 2) {
        expect(engine.clickStock()).toBe(true); // recycle
      } else {
        expect(engine.clickStock()).toBe(false); // exhausted after 3 passes
      }
    }
  });

  it('re-deals only when drawMode, scoringMode, or timed changes', () => {
    const engine = new SolitaireEngine({}, 77);
    const seedBefore = engine.getState().seed;

    const live = engine.applyOptions({
      ...engine.getState().options,
      statusBar: false,
      outlineDragging: true,
    });
    expect(live.redealt).toBe(false);
    expect(engine.getState().seed).toBe(seedBefore);

    const redealt = engine.applyOptions({
      ...engine.getState().options,
      timed: false,
    });
    expect(redealt.redealt).toBe(true);
    expect(engine.getState().seed).not.toBe(seedBefore);
  });

  it('sweeps eligible cards to foundations on right-click without auto-flipping', () => {
    const engine = new SolitaireEngine({ scoringMode: 'standard' }, 5);
    setInternalBoard(engine, {
      stock: [],
      waste: [makeCard(0, 2)],
      wasteVisibleCount: 1,
      foundations: [[], [], [], []],
      tableau: [
        [{ card: makeCard(0, 1), faceUp: true }],
        [
          { card: makeCard(0, 3), faceUp: false },
          { card: makeCard(1, 1), faceUp: true },
        ],
        [],
        [],
        [],
        [],
        [],
      ],
    });

    const moved = engine.sweepToFoundations();
    expect(moved).toBe(3); // AceC, TwoC, AceD
    const st = engine.getState();
    expect(st.foundations[0].map((c) => c.id)).toEqual([1, 2]);
    expect(st.foundations[1].map((c) => c.id)).toEqual([14]);
    expect(st.tableau[1][0]!.faceUp).toBe(false);
    expect(st.score).toBe(30);
    expect(st.canUndo).toBe(true);
  });

  it('detects win, stops timer, and applies timed bonus', () => {
    const engine = new SolitaireEngine(
      { scoringMode: 'standard', timed: true },
      1,
    );
    const almostDone: [Card[], Card[], Card[], Card[]] = [
      Array.from({ length: 13 }, (_, i) => makeCard(0, (i + 1) as Card['rank'])),
      Array.from({ length: 13 }, (_, i) => makeCard(1, (i + 1) as Card['rank'])),
      Array.from({ length: 13 }, (_, i) => makeCard(2, (i + 1) as Card['rank'])),
      Array.from({ length: 12 }, (_, i) => makeCard(3, (i + 1) as Card['rank'])),
    ];
    setInternalBoard(engine, {
      stock: [],
      waste: [],
      wasteVisibleCount: 0,
      foundations: almostDone,
      tableau: [
        [{ card: makeCard(3, 13), faceUp: true }],
        [],
        [],
        [],
        [],
        [],
        [],
      ],
    });

    // Simulate 35 seconds elapsed after starting
    expect(engine.clickStock()).toBe(false); // stock & waste empty, started still false
    // Start via valid move? First let's start via another tableau move or set time via an initial move!
    setInternalBoard(engine, {
      waste: [makeCard(3, 13)],
      wasteVisibleCount: 1,
      tableau: [[], [], [], [], [], [], []],
    });
    // Move King of Spades waste -> empty tableau 0 to start timer
    expect(
      engine.moveCards({ zone: 'waste' }, { zone: 'tableau', index: 0 }),
    ).toBe(true);
    for (let s = 0; s < 35; s++) {
      expect(engine.tickSecond()).toBe(true);
    }
    // 5 pts from waste->tab - 3 penalties of 2 pts (at 10, 20, 30s) = -1 clamped to 0!
    expect(engine.getState().score).toBe(0);

    // Move King of Spades tableau 0 -> foundation 3 to win!
    expect(engine.autoMoveToFoundation({ zone: 'tableau', index: 0 })).toBe(
      true,
    );
    const wonState = engine.getState();
    expect(wonState.won).toBe(true);
    expect(wonState.canUndo).toBe(false);
    // Score = 10 + floor(700000 / 35) = 20010
    expect(wonState.score).toBe(20010);
    expect(engine.tickSecond()).toBe(false); // timer stops on win
  });

  it('preserves exact stock recycle order in Draw-1 and Draw-3 even after playing cards mid-pass', () => {
    // Draw-1 full 24-card pass + recycle
    const e1 = new SolitaireEngine({ drawMode: 1, scoringMode: 'standard' }, 12345);
    const draw1Pass1: number[] = [];
    for (let i = 0; i < 24; i++) {
      expect(e1.clickStock()).toBe(true);
      const w = e1.getState().waste;
      draw1Pass1.push(w[w.length - 1]!.id);
    }
    expect(e1.clickStock()).toBe(true); // recycle
    const draw1Pass2: number[] = [];
    for (let i = 0; i < 24; i++) {
      expect(e1.clickStock()).toBe(true);
      const w = e1.getState().waste;
      draw1Pass2.push(w[w.length - 1]!.id);
    }
    expect(draw1Pass2).toEqual(draw1Pass1);

    // Draw-1 mid-pass card removal preserves relative order of the remaining cards
    const e1Partial = new SolitaireEngine({ drawMode: 1, scoringMode: 'standard' }, 1);
    setInternalBoard(e1Partial, {
      // stock.pop() draws from the end: draw order is 2C, 3C, AC, 4C, 5C, 6C
      stock: [
        makeCard(0, 6),
        makeCard(0, 5),
        makeCard(0, 4),
        makeCard(0, 1),
        makeCard(0, 3),
        makeCard(0, 2),
      ],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [[], [], [], [], [], [], []],
    });
    for (let i = 0; i < 3; i++) {
      expect(e1Partial.clickStock()).toBe(true);
    }
    expect(e1Partial.autoMoveToFoundation({ zone: 'waste' })).toBe(true); // plays Ace of Clubs
    for (let i = 0; i < 3; i++) {
      expect(e1Partial.clickStock()).toBe(true);
    }
    expect(e1Partial.clickStock()).toBe(true); // recycle remaining 5 cards
    const draw1Remaining: number[] = [];
    for (let i = 0; i < 5; i++) {
      expect(e1Partial.clickStock()).toBe(true);
      const w = e1Partial.getState().waste;
      draw1Remaining.push(w[w.length - 1]!.id);
    }
    expect(draw1Remaining).toEqual([
      makeCard(0, 2).id,
      makeCard(0, 3).id,
      makeCard(0, 4).id,
      makeCard(0, 5).id,
      makeCard(0, 6).id,
    ]);

    // Draw-3 full 24-card pass + recycle
    const e3 = new SolitaireEngine({ drawMode: 3, scoringMode: 'standard' }, 12345);
    const draw3Pass1: number[][] = [];
    for (let i = 0; i < 8; i++) {
      expect(e3.clickStock()).toBe(true);
      const w = e3.getState().waste;
      draw3Pass1.push(w.slice(-3).map((c) => c.id));
    }
    expect(e3.clickStock()).toBe(true); // recycle
    const draw3Pass2: number[][] = [];
    for (let i = 0; i < 8; i++) {
      expect(e3.clickStock()).toBe(true);
      const w = e3.getState().waste;
      draw3Pass2.push(w.slice(-3).map((c) => c.id));
    }
    expect(draw3Pass2).toEqual(draw3Pass1);

    // Draw-3 mid-pass card removal preserves exact physical flip order
    const e3Partial = new SolitaireEngine({ drawMode: 3, scoringMode: 'standard' }, 1);
    setInternalBoard(e3Partial, {
      // 1st triplet draws 2C, 3C, AC (top=AC); 2nd triplet draws 4C, 5C, 6C; 3rd draws 7C
      stock: [
        makeCard(0, 7),
        makeCard(0, 6),
        makeCard(0, 5),
        makeCard(0, 4),
        makeCard(0, 1),
        makeCard(0, 3),
        makeCard(0, 2),
      ],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [[], [], [], [], [], [], []],
    });
    expect(e3Partial.clickStock()).toBe(true);
    expect(e3Partial.autoMoveToFoundation({ zone: 'waste' })).toBe(true); // removes AC
    expect(e3Partial.clickStock()).toBe(true);
    expect(e3Partial.clickStock()).toBe(true);
    expect(e3Partial.clickStock()).toBe(true); // recycle remaining 6 cards
    expect(e3Partial.clickStock()).toBe(true);
    expect(e3Partial.getState().waste.map((c) => c.id)).toEqual([
      makeCard(0, 2).id,
      makeCard(0, 3).id,
      makeCard(0, 4).id,
    ]);
    expect(e3Partial.clickStock()).toBe(true);
    expect(e3Partial.getState().waste.slice(-3).map((c) => c.id)).toEqual([
      makeCard(0, 5).id,
      makeCard(0, 6).id,
      makeCard(0, 7).id,
    ]);
  });

  it('allows dragging partial face-up sub-sequences within the tableau', () => {
    const engine = new SolitaireEngine({ drawMode: 1 }, 1);
    setInternalBoard(engine, {
      stock: [],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [
        [
          { card: makeCard(3, 9), faceUp: true }, // 9S
          { card: makeCard(2, 8), faceUp: true }, // 8H
          { card: makeCard(0, 7), faceUp: true }, // 7C
          { card: makeCard(1, 6), faceUp: true }, // 6D
        ],
        [{ card: makeCard(1, 8), faceUp: true }], // 8D (valid red target for 7C)
        [{ card: makeCard(3, 8), faceUp: true }], // 8S (invalid same-color target)
        [],
        [],
        [],
        [],
      ],
    });

    expect(
      engine.canMoveCards(
        { zone: 'tableau', index: 0 },
        { zone: 'tableau', index: 2 },
        2,
      ),
    ).toBe(false);
    expect(
      engine.canMoveCards(
        { zone: 'tableau', index: 0 },
        { zone: 'tableau', index: 1 },
        2,
      ),
    ).toBe(true);

    expect(
      engine.moveCards(
        { zone: 'tableau', index: 0 },
        { zone: 'tableau', index: 1 },
        2,
      ),
    ).toBe(true);

    const st = engine.getState();
    expect(st.tableau[0].map((t) => t.card.id)).toEqual([
      makeCard(3, 9).id,
      makeCard(2, 8).id,
    ]);
    expect(st.tableau[1].map((t) => t.card.id)).toEqual([
      makeCard(1, 8).id,
      makeCard(0, 7).id,
      makeCard(1, 6).id,
    ]);
  });

  it('keeps cards underneath a depleted Draw-3 waste fan visible and playable', () => {
    const engine = new SolitaireEngine({ drawMode: 3 }, 1);
    setInternalBoard(engine, {
      // 1st draw-3: AC, AD, AH (top=AH); 2nd draw-3: 2C, 2D, 2H (top=2H)
      stock: [
        makeCard(2, 2),
        makeCard(1, 2),
        makeCard(0, 2),
        makeCard(2, 1),
        makeCard(1, 1),
        makeCard(0, 1),
      ],
      waste: [],
      wasteVisibleCount: 0,
      foundations: [[], [], [], []],
      tableau: [
        [{ card: makeCard(3, 3), faceUp: true }], // 3S accepts 2H
        [{ card: makeCard(0, 3), faceUp: true }], // 3C accepts 2D
        [{ card: makeCard(2, 3), faceUp: true }], // 3H accepts 2C
        [],
        [],
        [],
        [],
      ],
    });

    expect(engine.clickStock()).toBe(true);
    expect(engine.clickStock()).toBe(true);
    expect(engine.getState().waste).toHaveLength(6);
    expect(engine.getState().wasteVisibleCount).toBe(3);

    expect(engine.moveCards({ zone: 'waste' }, { zone: 'tableau', index: 0 })).toBe(true); // 2H
    expect(engine.moveCards({ zone: 'waste' }, { zone: 'tableau', index: 1 })).toBe(true); // 2D
    expect(engine.moveCards({ zone: 'waste' }, { zone: 'tableau', index: 2 })).toBe(true); // 2C

    let st = engine.getState();
    expect(st.waste).toHaveLength(3);
    expect(st.wasteVisibleCount).toBe(1);
    expect(st.waste[st.waste.length - 1]!.id).toBe(makeCard(2, 1).id); // AH

    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true); // plays AH
    st = engine.getState();
    expect(st.waste).toHaveLength(2);
    expect(st.wasteVisibleCount).toBe(1);
    expect(st.waste[st.waste.length - 1]!.id).toBe(makeCard(1, 1).id); // AD
    expect(engine.autoMoveToFoundation({ zone: 'waste' })).toBe(true); // plays AD
  });

  it('supports returning cards from foundation back to tableau with score penalties', () => {
    const stdEngine = new SolitaireEngine(
      { drawMode: 1, scoringMode: 'standard' },
      1,
    );
    setInternalBoard(stdEngine, {
      stock: [],
      waste: [makeCard(0, 2)], // 2C
      wasteVisibleCount: 1,
      foundations: [[], [], [], []],
      tableau: [
        [{ card: makeCard(2, 3), faceUp: true }], // 3H
        [{ card: makeCard(0, 1), faceUp: true }], // AC
        [],
        [],
        [],
        [],
        [],
      ],
    });
    expect(stdEngine.moveCards({ zone: 'tableau', index: 1 }, { zone: 'foundation', index: 0 })).toBe(true);
    expect(stdEngine.moveCards({ zone: 'waste' }, { zone: 'foundation', index: 0 })).toBe(true);
    expect(stdEngine.getState().score).toBe(20);

    expect(
      stdEngine.moveCards(
        { zone: 'foundation', index: 0 },
        { zone: 'tableau', index: 0 },
      ),
    ).toBe(true);
    const stdAfter = stdEngine.getState();
    expect(stdAfter.foundations[0].map((c) => c.id)).toEqual([makeCard(0, 1).id]);
    expect(stdAfter.tableau[0].map((t) => t.card.id)).toEqual([
      makeCard(2, 3).id,
      makeCard(0, 2).id,
    ]);
    expect(stdAfter.score).toBe(5); // 20 - 15

    const vegasEngine = new SolitaireEngine(
      { drawMode: 1, scoringMode: 'vegas' },
      1,
    );
    setInternalBoard(vegasEngine, {
      stock: [],
      waste: [makeCard(0, 2)],
      wasteVisibleCount: 1,
      foundations: [[], [], [], []],
      tableau: [
        [{ card: makeCard(2, 3), faceUp: true }],
        [{ card: makeCard(0, 1), faceUp: true }],
        [],
        [],
        [],
        [],
        [],
      ],
    });
    expect(vegasEngine.moveCards({ zone: 'tableau', index: 1 }, { zone: 'foundation', index: 0 })).toBe(true);
    expect(vegasEngine.moveCards({ zone: 'waste' }, { zone: 'foundation', index: 0 })).toBe(true);
    expect(vegasEngine.getState().score).toBe(-42); // -52 + 5 + 5

    expect(
      vegasEngine.moveCards(
        { zone: 'foundation', index: 0 },
        { zone: 'tableau', index: 0 },
      ),
    ).toBe(true);
    expect(vegasEngine.getState().score).toBe(-47); // -42 - 5
  });
});
