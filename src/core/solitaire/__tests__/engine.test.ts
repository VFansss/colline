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
});
