import { describe, expect, it } from 'vitest';
import { MinesweeperEngine } from '../engine';
import { PRESET_CONFIGS } from '../types';

describe('MinesweeperEngine', () => {
  it('initializes preset levels with exact grid dimensions and ready state', () => {
    const engine = new MinesweeperEngine({ difficulty: 'beginner', seed: 10 });
    expect(engine.getConfig()).toEqual(PRESET_CONFIGS.beginner);
    expect(engine.getHudSnapshot()).toMatchObject({
      difficulty: 'beginner',
      rows: 9,
      cols: 9,
      mineCount: 10,
      remainingMines: 10,
      status: 'ready',
      elapsedSeconds: 0,
      flaggedCount: 0,
      revealedCount: 0,
    });

    engine.setDifficulty('intermediate');
    expect(engine.getConfig()).toEqual(PRESET_CONFIGS.intermediate);

    engine.setDifficulty('expert');
    expect(engine.getConfig()).toEqual(PRESET_CONFIGS.expert);

    engine.setDifficulty('custom', { rows: 50, cols: 5, mines: 999 });
    expect(engine.getConfig()).toEqual({ rows: 24, cols: 9, mines: 184 });
  });

  it('guarantees first-click safety even at max density (24x30, 667 mines)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const engine = new MinesweeperEngine({
        difficulty: 'custom',
        custom: { rows: 24, cols: 30, mines: 667 },
        seed,
      });
      const res = engine.reveal(12, 15);
      expect(res.firstMove).toBe(true);
      expect(res.changed).toBe(true);
      expect(res.status).not.toBe('lost');
      expect(engine.getCell(12, 15)?.hasMine).toBe(false);
      expect(engine.getCell(12, 15)?.revealed).toBe(true);
      expect(engine.getHudSnapshot().elapsedSeconds).toBe(1);
    }
  });

  it('starts timer at 1 on first reveal, caps at 999, and keeps timer 0 when pre-flagging', () => {
    const engine = new MinesweeperEngine({ difficulty: 'beginner', seed: 7 });

    expect(engine.toggleMark(0, 0)).toBe(true);
    expect(engine.getHudSnapshot().status).toBe('ready');
    expect(engine.getHudSnapshot().elapsedSeconds).toBe(0);
    expect(engine.getHudSnapshot().remainingMines).toBe(9);
    expect(engine.tickSecond()).toBe(false);
    expect(engine.getHudSnapshot().elapsedSeconds).toBe(0);

    const res = engine.reveal(4, 4);
    expect(res.firstMove).toBe(true);
    expect(engine.getHudSnapshot().status).toBe('playing');
    expect(engine.getHudSnapshot().elapsedSeconds).toBe(1);

    for (let i = 0; i < 1200; i++) {
      engine.tickSecond();
    }
    expect(engine.getHudSnapshot().elapsedSeconds).toBe(999);
    expect(engine.tickSecond()).toBe(false);
  });

  it('cycles marks with Marks (?) enabled and disabled, and blocks left click only on flags', () => {
    const engine = MinesweeperEngine.fromFixedMines(9, 9, [80], {
      marksEnabled: true,
    });

    // Marks ON: none -> flag -> question -> none
    expect(engine.toggleMark(0, 0)).toBe(true);
    expect(engine.getCell(0, 0)?.mark).toBe('flag');
    expect(engine.getHudSnapshot().remainingMines).toBe(0);

    // Left click on flag is ignored
    const blocked = engine.reveal(0, 0);
    expect(blocked.changed).toBe(false);
    expect(engine.getHudSnapshot().status).toBe('ready');

    // Next mark -> question
    expect(engine.toggleMark(0, 0)).toBe(true);
    expect(engine.getCell(0, 0)?.mark).toBe('question');
    expect(engine.getHudSnapshot().remainingMines).toBe(1);

    // Next mark -> none
    expect(engine.toggleMark(0, 0)).toBe(true);
    expect(engine.getCell(0, 0)?.mark).toBe('none');

    // Marks OFF: none -> flag -> none; existing '?' also clears to none
    engine.toggleMark(0, 1);
    engine.toggleMark(0, 1); // question on (0,1)
    engine.setMarksEnabled(false);
    expect(engine.toggleMark(0, 1)).toBe(true);
    expect(engine.getCell(0, 1)?.mark).toBe('none');

    expect(engine.toggleMark(0, 2)).toBe(true);
    expect(engine.getCell(0, 2)?.mark).toBe('flag');
    expect(engine.toggleMark(0, 2)).toBe(true);
    expect(engine.getCell(0, 2)?.mark).toBe('none');

    // Left click on '?' reveals the cell
    engine.setMarksEnabled(true);
    engine.toggleMark(2, 2);
    engine.toggleMark(2, 2);
    expect(engine.getCell(2, 2)?.mark).toBe('question');
    const revQ = engine.reveal(2, 2);
    expect(revQ.changed).toBe(true);
    expect(engine.getCell(2, 2)?.revealed).toBe(true);
    expect(engine.getCell(2, 2)?.mark).toBe('none');
  });

  it('performs iterative flood-fill stopping at flags while uncovering safe ? marks and winning', () => {
    // 9x9 with a single mine at bottom-right (8,8) -> index 80
    const engine = MinesweeperEngine.fromFixedMines(9, 9, [80]);

    // Put a flag at (4,4) -> index 40, and a '?' at (3,3) -> index 30
    engine.toggleMark(4, 4);
    engine.toggleMark(3, 3);
    engine.toggleMark(3, 3);

    const res = engine.reveal(0, 0);
    expect(res.changed).toBe(true);
    // Flagged safe cell (4,4) was skipped by flood-fill, so game is still playing
    expect(res.status).toBe('playing');
    expect(engine.getCell(4, 4)?.revealed).toBe(false);
    expect(engine.getCell(4, 4)?.mark).toBe('flag');
    // '?' safe cell was revealed and cleared
    expect(engine.getCell(3, 3)?.revealed).toBe(true);
    expect(engine.getCell(3, 3)?.mark).toBe('none');

    // Unflag and reveal (4,4) to complete all 80 safe cells -> win auto-flags (8,8)!
    engine.toggleMark(4, 4);
    const winRes = engine.reveal(4, 4);
    expect(winRes.status).toBe('won');
    expect(engine.getCell(8, 8)?.mark).toBe('flag');
    expect(engine.getHudSnapshot().remainingMines).toBe(0);
    expect(engine.tickSecond()).toBe(false);
  });

  it('handles chording success, no-op mismatch, and multi-mine loss', () => {
    // Mines at (0,0)=0 and (0,2)=2 on 9x9
    const engine = MinesweeperEngine.fromFixedMines(9, 9, [0, 2]);
    // Reveal (1,1) which has adjacentMines === 2
    expect(engine.reveal(1, 1).status).toBe('playing');
    expect(engine.getCell(1, 1)?.adjacentMines).toBe(2);

    // Only 1 flag -> chord is no-op
    engine.toggleMark(0, 0);
    expect(engine.chord(1, 1).changed).toBe(false);

    // Flag second mine (0,2) -> chord opens (0,1), (1,0), (1,2), (2,0), (2,1), (2,2) and flood-fills rest!
    engine.toggleMark(0, 2);
    const chordWin = engine.chord(1, 1);
    expect(chordWin.changed).toBe(true);
    expect(chordWin.status).toBe('won');
    expect(engine.getHudSnapshot().remainingMines).toBe(0);

    // Now test chording loss when a wrong flag is placed:
    // Mines at (0,0)=0 and (0,1)=1; wrong flag at (1,0)=9 and (1,2)=11
    const lossEngine = MinesweeperEngine.fromFixedMines(9, 9, [0, 1]);
    lossEngine.reveal(1, 1); // adjacentMines = 2
    lossEngine.toggleMark(1, 0); // wrong flag
    lossEngine.toggleMark(1, 2); // wrong flag
    const lossRes = lossEngine.chord(1, 1);
    expect(lossRes.changed).toBe(true);
    expect(lossRes.status).toBe('lost');
    // Both hit mines (0,0) and (0,1) should be exploded
    expect(lossEngine.getCell(0, 0)?.exploded).toBe(true);
    expect(lossEngine.getCell(0, 1)?.exploded).toBe(true);
    // Wrong flags remain flagged (unrevealed) so renderer draws wrong-flag X
    expect(lossEngine.getCell(1, 0)?.mark).toBe('flag');
    expect(lossEngine.getCell(1, 0)?.revealed).toBe(false);
    // Further grid interactions are ignored after loss
    expect(lossEngine.reveal(5, 5).changed).toBe(false);
    expect(lossEngine.toggleMark(5, 5)).toBe(false);

    // newGame resets cleanly
    lossEngine.newGame(123);
    expect(lossEngine.getHudSnapshot()).toMatchObject({
      status: 'ready',
      elapsedSeconds: 0,
      flaggedCount: 0,
      revealedCount: 0,
    });
  });

  it('reveals unflagged mines while keeping correct flags intact on loss', () => {
    // Mines at (0,0)=0 and (0,1)=1 and (8,8)=80
    const engine = MinesweeperEngine.fromFixedMines(9, 9, [0, 1, 80]);
    engine.toggleMark(0, 0); // correct flag
    engine.toggleMark(5, 5); // wrong flag
    engine.reveal(0, 1); // boom!

    expect(engine.getHudSnapshot().status).toBe('lost');
    expect(engine.getCell(0, 1)?.exploded).toBe(true);
    expect(engine.getCell(0, 1)?.revealed).toBe(true);
    // Unflagged mine (8,8) is revealed without exploded flag
    expect(engine.getCell(8, 8)?.revealed).toBe(true);
    expect(engine.getCell(8, 8)?.exploded).toBe(false);
    // Correct flag stays flagged & unrevealed
    expect(engine.getCell(0, 0)?.mark).toBe('flag');
    expect(engine.getCell(0, 0)?.revealed).toBe(false);
    // Wrong flag stays flagged & unrevealed
    expect(engine.getCell(5, 5)?.mark).toBe('flag');
    expect(engine.getCell(5, 5)?.revealed).toBe(false);
  });
});
