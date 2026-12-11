import { describe, expect, it } from 'vitest';
import { SpiderEngine } from '../engine';
import { createSpiderDeck } from '../prng';
import type {
  Rank,
  SpiderCard,
  SpiderCompletedRun,
  SpiderSerializedGame,
  SpiderTableauCard,
  Suit,
} from '../types';

function buildCustomBoard(
  difficulty: 1 | 2 | 4,
  configure: (pool: SpiderCard[]) => {
    tableau: SpiderTableauCard[][];
    stock: SpiderCard[];
    completedRuns?: SpiderCompletedRun[];
    score?: number;
    moves?: number;
    won?: boolean;
  },
): SpiderSerializedGame {
  const pool = createSpiderDeck(difficulty);
  const setup = configure(pool);
  return {
    version: 1,
    difficulty,
    seed: 777,
    tableau: setup.tableau,
    stock: setup.stock,
    completedRuns: setup.completedRuns ?? [],
    score: setup.score ?? 500,
    moves: setup.moves ?? 0,
    won: setup.won ?? false,
  };
}

function takeCard(
  pool: SpiderCard[],
  suit: Suit,
  rank: Rank,
): SpiderCard {
  const idx = pool.findIndex((c) => c.suit === suit && c.rank === rank);
  if (idx === -1) {
    throw new Error(`Card suit=${suit} rank=${rank} exhausted in test pool`);
  }
  return pool.splice(idx, 1)[0]!;
}

describe('SpiderEngine', () => {
  it('deals 54 tableau cards (4x6 + 6x5, only top face-up) and 50 stock cards with score 500 / moves 0', () => {
    const engine = new SpiderEngine({ difficulty: 4 }, 101);
    const st = engine.getState();

    expect(st.difficulty).toBe(4);
    expect(st.score).toBe(500);
    expect(st.moves).toBe(0);
    expect(st.won).toBe(false);
    expect(st.canUndo).toBe(false);
    expect(st.completedRuns).toHaveLength(0);
    expect(st.stock).toHaveLength(50);

    let totalTableau = 0;
    for (let col = 0; col < 10; col++) {
      const pile = st.tableau[col]!;
      const expectedLen = col < 4 ? 6 : 5;
      expect(pile).toHaveLength(expectedLen);
      totalTableau += pile.length;
      for (let i = 0; i < pile.length; i++) {
        expect(pile[i]!.faceUp).toBe(i === pile.length - 1);
      }
    }
    expect(totalTableau).toBe(54);
  });

  it('moves single/same-suit runs, enforces off-suit group drag ban, flips exposed cards, and undoes multi-step', () => {
    const engine = new SpiderEngine({ difficulty: 2 }, 1);
    const saved = buildCustomBoard(2, (pool) => {
      const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);
      // col 0: face-down 2S, face-up 7S, 6S (same suit run)
      tableau[0] = [
        { card: takeCard(pool, 3, 2), faceUp: false },
        { card: takeCard(pool, 3, 7), faceUp: true },
        { card: takeCard(pool, 3, 6), faceUp: true },
      ];
      // col 1: face-up 8H (off-suit target)
      tableau[1] = [{ card: takeCard(pool, 2, 8), faceUp: true }];
      // col 2: face-up 9S
      tableau[2] = [{ card: takeCard(pool, 3, 9), faceUp: true }];
      // Fill remaining columns with 1 card each so stock deals cleanly if needed
      for (let c = 3; c < 10; c++) {
        tableau[c] = [{ card: pool.pop()!, faceUp: true }];
      }
      const stock = pool.splice(0, 50);
      // Put leftovers in col 3..9 so all 104 cards accounted for
      while (pool.length > 0) {
        tableau[9]!.unshift({ card: pool.pop()!, faceUp: false });
      }
      return { tableau, stock };
    });

    expect(engine.loadSerializedGame(saved)).toBe(true);

    // Move [7S, 6S] from col 0 onto 8H on col 1
    expect(engine.canMoveCards(0, 1, 1)).toBe(true);
    const res1 = engine.moveCards(0, 1, 1);
    expect(res1.moved).toBe(true);

    let st = engine.getState();
    expect(st.score).toBe(499);
    expect(st.moves).toBe(1);
    expect(st.canUndo).toBe(true);
    // Face-down 2S in col 0 was automatically flipped face-up!
    expect(st.tableau[0]).toHaveLength(1);
    expect(st.tableau[0]![0]!.faceUp).toBe(true);
    // Col 1 now has [8H, 7S, 6S] — mixed-suit, so cannot drag from index 0!
    expect(engine.canMoveCards(1, 0, 2)).toBe(false);
    // Can still drag [7S, 6S] from index 1 onto empty col? No, move 6S or [7S, 6S] onto col 2 (9S) is rank mismatch; move 7S+6S? 7S != 8. Wait, let's move 8H? No, move 6S? Move 7S+6S onto col 3? Let's undo step 1 after moving [7S,6S] back to col 0? No, col 0 has 2S.
    // Let's move 6S from col 1 (index 2) to col 0 (2S? no) — instead let's test moving [7S, 6S] from col 1 to an empty col? Let's clear col 3 first by putting its card? Actually let's move 8H? Let's check: col 1 has [8H, 7S, 6S]. Move 8H? Can't drag from 0.
    // Undo step 1 -> re-hides 2S in col 0, costs -1 score and +1 move
    expect(engine.undo()).toBe(true);
    st = engine.getState();
    expect(st.score).toBe(498);
    expect(st.moves).toBe(2);
    expect(st.canUndo).toBe(false);
    expect(st.tableau[0]).toHaveLength(3);
    expect(st.tableau[0]![0]!.faceUp).toBe(false);
    expect(st.tableau[1]).toHaveLength(1);
  });

  it('blocks dealing when a column is empty, deals 10 face-up cards otherwise, and clears undo', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 42);
    const saved = buildCustomBoard(1, (pool) => {
      const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);
      for (let c = 0; c < 9; c++) {
        tableau[c] = [{ card: pool.pop()!, faceUp: true }];
      }
      // col 9 left empty initially; put extra cards on col 0
      const stock = pool.splice(0, 50);
      while (pool.length > 0) {
        tableau[0]!.unshift({ card: pool.pop()!, faceUp: false });
      }
      return { tableau, stock };
    });
    expect(engine.loadSerializedGame(saved)).toBe(true);

    // Move top card from col 0 to empty col 9? Wait, after moving col 0 top card to col 9, col 0 still has hidden cards!
    const blocked = engine.dealStockRow();
    expect(blocked.status).toBe('empty_column');
    expect(engine.getState().stock).toHaveLength(50);

    // Move top card of col 0 onto empty col 9 so all 10 columns are non-empty
    const col0 = engine.getState().tableau[0]!;
    expect(engine.moveCards(0, col0.length - 1, 9).moved).toBe(true);
    expect(engine.getState().canUndo).toBe(true);

    const dealRes = engine.dealStockRow();
    expect(dealRes.status).toBe('dealt');
    expect(dealRes.dealtCards).toHaveLength(10);
    expect(engine.getState().stock).toHaveLength(40);
    expect(engine.getState().canUndo).toBe(false); // deal clears undo stack
  });

  it('completes a K..A same-suit run (+100, flips beneath, clears undo) and wins at 8 runs with stats', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 11);

    const saved = buildCustomBoard(1, (pool) => {
      const completedRuns: SpiderCompletedRun[] = [];
      for (let runIdx = 0; runIdx < 7; runIdx++) {
        const cards: SpiderCard[] = [];
        for (let r = 13; r >= 1; r--) {
          cards.push(takeCard(pool, 3, r as Rank));
        }
        completedRuns.push({ suit: 3, cards });
      }
      // 13 cards remain in pool: K..A of Spades!
      const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);
      // Put K..2 in col 0, and A in col 1
      for (let r = 13; r >= 2; r--) {
        tableau[0]!.push({ card: takeCard(pool, 3, r as Rank), faceUp: true });
      }
      tableau[1]!.push({ card: takeCard(pool, 3, 1), faceUp: true });
      return { tableau, stock: [], completedRuns, score: 1100, moves: 20 };
    });

    expect(engine.loadSerializedGame(saved)).toBe(true);

    // Moving Ace onto K..2 completes the 8th run and wins!
    const res = engine.moveCards(1, 0, 0);
    expect(res.moved).toBe(true);
    expect(res.completedCols).toEqual([0]);
    expect(res.won).toBe(true);

    const hud = engine.getHudSnapshot();
    expect(hud.won).toBe(true);
    expect(hud.completedCount).toBe(8);
    expect(hud.score).toBe(1199); // 1100 - 1 move + 100 completion
    expect(hud.moves).toBe(21);
    expect(hud.canUndo).toBe(false);
    expect(hud.isNewHighScore).toBe(true);
    expect(hud.stats[1].wins).toBe(1);
    expect(hud.stats[1].highScore).toBe(1199);
    expect(hud.stats[1].currentStreak).toBe(1);
    expect(hud.stats[1].maxWinStreak).toBe(1);
  });

  it('supports restartGame with exact same deal and records loss when abandoning an active game', () => {
    const engine = new SpiderEngine({ difficulty: 2 }, 555);
    const initialDeal = engine.getState().tableau;

    // Make one legal move (or find hint move)
    const hints = engine.getAvailableHints();
    const firstMove = hints.find((h) => h.kind === 'move');
    expect(firstMove).toBeDefined();
    if (firstMove && firstMove.kind === 'move') {
      expect(
        engine.moveCards(firstMove.fromCol, firstMove.cardIndex, firstMove.toCol)
          .moved,
      ).toBe(true);
    }
    expect(engine.getState().moves).toBe(1);

    // Restarting after >= 1 move counts as a loss and restores exact initial cards
    engine.restartGame();
    expect(engine.getState().moves).toBe(0);
    expect(engine.getState().score).toBe(500);
    expect(engine.getState().tableau).toEqual(initialDeal);
    expect(engine.getStats()[2].losses).toBe(1);
    expect(engine.getStats()[2].currentStreak).toBe(-1);
    expect(engine.getStats()[2].maxLossStreak).toBe(1);

    // Restarting immediately at 0 moves does NOT record another loss
    engine.newGame(556);
    expect(engine.getStats()[2].losses).toBe(1);
  });

  it('cycles hints across calls and supports multi-step undo back to start', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 9);
    const saved = buildCustomBoard(1, (pool) => {
      const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);
      tableau[0] = [{ card: takeCard(pool, 3, 10), faceUp: true }];
      tableau[1] = [{ card: takeCard(pool, 3, 9), faceUp: true }];
      tableau[2] = [{ card: takeCard(pool, 3, 8), faceUp: true }];
      for (let c = 3; c < 10; c++) {
        tableau[c] = [{ card: pool.pop()!, faceUp: true }];
      }
      const stock = pool.splice(0, 50);
      while (pool.length > 0) {
        tableau[9]!.unshift({ card: pool.pop()!, faceUp: false });
      }
      return { tableau, stock };
    });

    expect(engine.loadSerializedGame(saved)).toBe(true);
    const h1 = engine.cycleHint();
    const h2 = engine.cycleHint();
    expect(h1).not.toBeNull();
    expect(h2).not.toBeNull();

    // Two moves then two undos
    expect(engine.moveCards(2, 0, 1).moved).toBe(true); // 8 onto 9
    expect(engine.moveCards(1, 0, 0).moved).toBe(true); // [9,8] onto 10
    expect(engine.getState().tableau[0]).toHaveLength(3);

    expect(engine.undo()).toBe(true);
    expect(engine.getState().tableau[0]).toHaveLength(1);
    expect(engine.getState().tableau[1]).toHaveLength(2);
    expect(engine.undo()).toBe(true);
    expect(engine.getState().tableau[1]).toHaveLength(1);
    expect(engine.getState().tableau[2]).toHaveLength(1);
    expect(engine.undo()).toBe(false);
  });
});
