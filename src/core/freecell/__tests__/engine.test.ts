import { describe, expect, it } from 'vitest';
import { FreecellEngine } from '../engine';
import { makeCard } from '../prng';
import type { Card } from '../types';

function setInternalBoard(
  engine: FreecellEngine,
  patch: {
    freeCells?: [Card | null, Card | null, Card | null, Card | null];
    homeCells?: [Card[], Card[], Card[], Card[]];
    cascades?: [
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
    ];
  },
): void {
  const raw = engine as unknown as {
    freeCells: [Card | null, Card | null, Card | null, Card | null];
    homeCells: [Card[], Card[], Card[], Card[]];
    cascades: [
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
      Card[],
    ];
  };
  if (patch.freeCells) raw.freeCells = patch.freeCells;
  if (patch.homeCells) raw.homeCells = patch.homeCells;
  if (patch.cascades) raw.cascades = patch.cascades;
}

describe('FreecellEngine', () => {
  it('triggers safe auto-moves only after player moves and undoes atomically', () => {
    const engine = new FreecellEngine({}, 1_000_000);
    // On deal #1000000, col 1 ends with AS, AH — must remain in col 1 initially
    let st = engine.getState();
    expect(st.cardsLeft).toBe(52);
    expect(st.cascades[1]![st.cascades[1]!.length - 1]).toEqual(
      makeCard(2, 1),
    );
    expect(st.canUndo).toBe(false);

    // Move 10S from col 0 to FreeCell 0 -> AH and AS cascade safely to HomeCells 0 and 1
    const res = engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'freecell', index: 0 },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error('expected ok');
    expect(res.autoMoves).toHaveLength(2);
    expect(res.autoMoves.map((a) => a.card)).toEqual([
      makeCard(2, 1),
      makeCard(3, 1),
    ]);

    st = engine.getState();
    expect(st.cardsLeft).toBe(50);
    expect(st.freeCells[0]).toEqual(makeCard(3, 10));
    expect(st.homeCells[0]).toEqual([makeCard(2, 1)]);
    expect(st.homeCells[1]).toEqual([makeCard(3, 1)]);
    expect(st.canUndo).toBe(true);

    // Undo restores both the player move and both auto-moves atomically
    expect(engine.undo()).toBe(true);
    st = engine.getState();
    expect(st.cardsLeft).toBe(52);
    expect(st.freeCells[0]).toBeNull();
    expect(st.homeCells[0]).toHaveLength(0);
    expect(st.homeCells[1]).toHaveLength(0);
    expect(st.cascades[1]!).toHaveLength(7);
    expect(st.canUndo).toBe(false);
    expect(engine.undo()).toBe(false);
  });

  it('enforces supermove limits and reports exact required/maxAllowed counts', () => {
    const engine = new FreecellEngine({}, 1);
    setInternalBoard(engine, {
      freeCells: [
        makeCard(0, 12),
        makeCard(1, 12),
        makeCard(2, 12),
        makeCard(3, 12),
      ], // 0 empty freeCells -> max = 1 on non-empty cascade without empty cols
      homeCells: [[], [], [], []],
      cascades: [
        [makeCard(3, 6), makeCard(2, 5)],
        [makeCard(2, 7)],
        [makeCard(0, 9)],
        [makeCard(1, 9)],
        [makeCard(2, 9)],
        [makeCard(3, 9)],
        [makeCard(0, 8)],
        [makeCard(1, 8)],
      ],
    });

    const tooBig = engine.resolveClickMove(
      { zone: 'cascade', index: 0 },
      { zone: 'cascade', index: 1 },
    );
    expect(tooBig).toEqual({
      ok: false,
      reason: 'supermove_limit',
      required: 2,
      maxAllowed: 1,
    });

    // Free one FreeCell -> capacity becomes 2
    setInternalBoard(engine, {
      freeCells: [null, makeCard(1, 12), makeCard(2, 12), makeCard(3, 12)],
    });
    const allowed = engine.resolveClickMove(
      { zone: 'cascade', index: 0 },
      { zone: 'cascade', index: 1 },
    );
    expect(allowed.ok).toBe(true);
    expect(engine.getState().cascades[1]).toHaveLength(3);
  });

  it('prompts move-column vs single-card when moving stack to an empty cascade', () => {
    const engine = new FreecellEngine({}, 1);
    setInternalBoard(engine, {
      freeCells: [null, null, null, null],
      homeCells: [[], [], [], []],
      cascades: [
        [makeCard(3, 8), makeCard(2, 7), makeCard(0, 6)],
        [],
        [makeCard(1, 9)],
        [makeCard(2, 9)],
        [makeCard(3, 9)],
        [makeCard(0, 9)],
        [makeCard(1, 8)],
        [makeCard(2, 8)],
      ],
    });

    const res = engine.resolveClickMove(
      { zone: 'cascade', index: 0 },
      { zone: 'cascade', index: 1 },
    );
    expect(res).toEqual({
      ok: false,
      reason: 'ambiguous_empty_column',
      fromCol: 0,
      toCol: 1,
      maxStackCount: 3,
    });

    // User chooses full stack
    const stackRes = engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'cascade', index: 1 },
      3,
    );
    expect(stackRes.ok).toBe(true);
    expect(engine.getState().cascades[0]).toHaveLength(0);
    expect(engine.getState().cascades[1]).toHaveLength(3);

    // Undo and move only single card instead
    expect(engine.undo()).toBe(true);
    const singleRes = engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'cascade', index: 1 },
      1,
    );
    expect(singleRes.ok).toBe(true);
    expect(engine.getState().cascades[0]).toHaveLength(2);
    expect(engine.getState().cascades[1]).toEqual([makeCard(0, 6)]);
  });

  it('handles double-click to FreeCell / HomeCell and HomeCell lock', () => {
    const engine = new FreecellEngine({}, 1);
    setInternalBoard(engine, {
      freeCells: [null, null, null, null],
      homeCells: [[makeCard(0, 1)], [], [], []],
      cascades: [
        [makeCard(0, 4)],
        [makeCard(3, 5)],
        [makeCard(1, 6)],
        [makeCard(2, 7)],
        [makeCard(0, 8)],
        [],
        [],
        [],
      ],
    });

    // Double-click cascade 1 -> FreeCell 0
    const d1 = engine.doubleClick({ zone: 'cascade', index: 1 });
    expect(d1.ok).toBe(true);
    expect(engine.getState().freeCells[0]).toEqual(makeCard(3, 5));

    // Double-click FreeCell 0 (5S, cannot go to HomeCell) -> illegal_move
    const dFcFail = engine.doubleClick({ zone: 'freecell', index: 0 });
    expect(dFcFail).toEqual({ ok: false, reason: 'illegal_move' });

    // HomeCells are locked
    expect(
      engine.canMove(
        { zone: 'homecell', index: 0 },
        { zone: 'freecell', index: 1 },
      ),
    ).toEqual({ ok: false, reason: 'home_locked' });

    // Fill remaining FreeCells -> doubleClick reports no_empty_freecell
    engine.doubleClick({ zone: 'cascade', index: 2 });
    engine.doubleClick({ zone: 'cascade', index: 3 });
    engine.doubleClick({ zone: 'cascade', index: 4 });
    const fullErr = engine.doubleClick({ zone: 'cascade', index: 0 });
    expect(fullErr).toEqual({ ok: false, reason: 'no_empty_freecell' });

    // Double-click FreeCell holding 2C sends it to HomeCell 0
    setInternalBoard(engine, {
      freeCells: [makeCard(0, 2), null, null, null],
    });
    const dFcHome = engine.doubleClick({ zone: 'freecell', index: 0 });
    expect(dFcHome.ok).toBe(true);
    expect(engine.getState().homeCells[0]).toHaveLength(2);

    // Disabling doubleClickEmptyFreeCell prevents moving cascade -> FreeCell on doubleClick
    engine.setOptions({ doubleClickEmptyFreeCell: false });
    setInternalBoard(engine, { freeCells: [null, null, null, null] });
    expect(engine.doubleClick({ zone: 'cascade', index: 0 })).toEqual({
      ok: false,
      reason: 'illegal_move',
    });
  });

  it('supports restartGame, win detection, and deadlock + undo recovery', () => {
    const engine = new FreecellEngine({}, 617);
    engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'freecell', index: 0 },
    );
    expect(engine.getState().moves).toBe(1);

    engine.restartGame();
    expect(engine.getState().gameNumber).toBe(617);
    expect(engine.getState().moves).toBe(0);
    expect(engine.getState().canUndo).toBe(false);

    // Near-win scenario: 51 cards home, KC in cascade 0 -> move KC to HomeCell 3 -> won!
    const almostHome: [Card[], Card[], Card[], Card[]] = [
      Array.from({ length: 13 }, (_, i) => makeCard(0, (i + 1) as Card['rank'])),
      Array.from({ length: 13 }, (_, i) => makeCard(1, (i + 1) as Card['rank'])),
      Array.from({ length: 13 }, (_, i) => makeCard(2, (i + 1) as Card['rank'])),
      Array.from({ length: 12 }, (_, i) => makeCard(3, (i + 1) as Card['rank'])),
    ];
    setInternalBoard(engine, {
      freeCells: [null, null, null, null],
      homeCells: almostHome,
      cascades: [[makeCard(3, 13)], [], [], [], [], [], [], []],
    });
    const winMove = engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'homecell', index: 3 },
    );
    expect(winMove.ok).toBe(true);
    expect(engine.getState().won).toBe(true);
    expect(engine.getState().cardsLeft).toBe(0);

    // Deadlock + undo recovery
    setInternalBoard(engine, {
      freeCells: [
        null,
        makeCard(1, 13),
        makeCard(2, 13),
        makeCard(3, 13),
      ],
      homeCells: [[], [], [], []],
      cascades: [
        [makeCard(0, 12), makeCard(0, 13)],
        [makeCard(1, 12), makeCard(1, 4)],
        [makeCard(2, 12), makeCard(2, 4)],
        [makeCard(3, 12), makeCard(3, 4)],
        [makeCard(0, 10), makeCard(0, 7)],
        [makeCard(1, 10), makeCard(1, 7)],
        [makeCard(2, 10), makeCard(2, 7)],
        [makeCard(3, 10), makeCard(3, 7)],
      ],
    });
    expect(engine.getState().noMoves).toBe(false);
    // Move last FreeCell slot with KC -> causes deadlock!
    engine.move(
      { zone: 'cascade', index: 0 },
      { zone: 'freecell', index: 0 },
    );
    expect(engine.getState().noMoves).toBe(true);
    expect(engine.undo()).toBe(true);
    expect(engine.getState().noMoves).toBe(false);
  });
});
