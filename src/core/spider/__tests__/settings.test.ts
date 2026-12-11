import { describe, expect, it } from 'vitest';
import { createSpiderDeck } from '../prng';
import {
  DEFAULT_SPIDER_BACK_ID,
  DEFAULT_SPIDER_DIFFICULTY,
  DEFAULT_SPIDER_OPTIONS,
  sanitizeSpiderSavedGame,
  sanitizeSpiderSettings,
} from '../settings';
import type { SpiderSerializedGame } from '../types';

function makeValidSavedGame(difficulty: 1 | 2 | 4 = 1): SpiderSerializedGame {
  const deck = createSpiderDeck(difficulty);
  const tableau = Array.from({ length: 10 }, () =>
    [] as Array<{ card: (typeof deck)[number]; faceUp: boolean }>,
  );
  let idx = 0;
  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      tableau[col]!.push({ card: deck[idx++]!, faceUp: i === count - 1 });
    }
  }
  return {
    version: 1,
    difficulty,
    seed: 1234,
    tableau,
    stock: deck.slice(idx),
    completedRuns: [],
    score: 500,
    moves: 0,
    won: false,
  };
}

describe('Spider Settings & Save Sanitization', () => {
  it('returns safe defaults on undefined or corrupted settings input', () => {
    const def = sanitizeSpiderSettings(undefined);
    expect(def.version).toBe(1);
    expect(def.difficulty).toBe(DEFAULT_SPIDER_DIFFICULTY);
    expect(def.options).toEqual(DEFAULT_SPIDER_OPTIONS);
    expect(def.backId).toBe(DEFAULT_SPIDER_BACK_ID);
    expect(def.stats[1].wins).toBe(0);

    const corrupted = sanitizeSpiderSettings({
      difficulty: 3,
      backId: 999,
      options: {
        sound: 'yes',
        showScore: false,
        outlineDragging: true,
        animateDeal: 1,
        autoSave: true,
      },
      stats: {
        1: { wins: -2, losses: 3, highScore: 712, maxWinStreak: 1, maxLossStreak: 2, currentStreak: -2 },
        2: 'broken',
      },
    });
    expect(corrupted.difficulty).toBe(1);
    expect(corrupted.backId).toBe(54);
    expect(corrupted.options).toEqual({
      sound: true,
      showScore: false,
      outlineDragging: true,
      animateDeal: true,
      autoSave: true,
    });
    expect(corrupted.stats[1]).toEqual({
      wins: 0,
      losses: 3,
      highScore: 712,
      maxWinStreak: 1,
      maxLossStreak: 2,
      currentStreak: -2,
    });
    expect(corrupted.stats[2].wins).toBe(0);
  });

  it('validates saved game integrity including exact 104-card deck ownership', () => {
    const valid = makeValidSavedGame(2);
    expect(sanitizeSpiderSavedGame(valid)).toEqual(valid);

    expect(sanitizeSpiderSavedGame(null)).toBeNull();
    expect(sanitizeSpiderSavedGame({ ...valid, version: 2 })).toBeNull();
    expect(sanitizeSpiderSavedGame({ ...valid, score: -10 })).toBeNull();
    expect(
      sanitizeSpiderSavedGame({ ...valid, stock: valid.stock.slice(0, 45) }),
    ).toBeNull();

    // Duplicate card uid must fail validation
    const dupTableau = valid.tableau.map((c) => [...c]);
    dupTableau[0]![0] = dupTableau[0]![1]!;
    expect(
      sanitizeSpiderSavedGame({ ...valid, tableau: dupTableau }),
    ).toBeNull();
  });
});
