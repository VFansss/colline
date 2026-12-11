import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FREECELL_OPTIONS,
  DEFAULT_FREECELL_STATS,
  DEFAULT_SESSION_STATS,
  clearAllStats,
  computeWinPercent,
  recordLoss,
  recordWin,
  sanitizeFreecellSettings,
} from '../settings';

describe('FreeCell settings & statistics', () => {
  it('sanitizes missing, invalid, or partial settings safely', () => {
    expect(sanitizeFreecellSettings(undefined)).toEqual({
      version: 1,
      options: DEFAULT_FREECELL_OPTIONS,
      stats: DEFAULT_FREECELL_STATS,
    });
    expect(sanitizeFreecellSettings('corrupt')).toEqual({
      version: 1,
      options: DEFAULT_FREECELL_OPTIONS,
      stats: DEFAULT_FREECELL_STATS,
    });

    const partial = sanitizeFreecellSettings({
      options: {
        displayMessages: false,
        quickPlay: 'invalid',
        doubleClickEmptyFreeCell: false,
      },
      stats: {
        totalWon: 5,
        totalLost: -3,
        bestWinStreak: 99,
        bestLossStreak: 4,
        currentStreak: 3,
      },
    });
    expect(partial).toEqual({
      version: 1,
      options: {
        displayMessages: false,
        quickPlay: false,
        doubleClickEmptyFreeCell: false,
      },
      stats: {
        totalWon: 5,
        totalLost: 0,
        bestWinStreak: 5,
        bestLossStreak: 0,
        currentStreak: 3,
      },
    });
  });

  it('tracks wins, losses, streaks, win percentage, and reset', () => {
    let stats = { ...DEFAULT_FREECELL_STATS };
    let session = { ...DEFAULT_SESSION_STATS };

    expect(computeWinPercent(stats.totalWon, stats.totalLost)).toBe(0);

    ({ stats, session } = recordWin(stats, session));
    ({ stats, session } = recordWin(stats, session));
    expect(stats).toEqual({
      totalWon: 2,
      totalLost: 0,
      bestWinStreak: 2,
      bestLossStreak: 0,
      currentStreak: 2,
    });
    expect(session).toEqual({ sessionWon: 2, sessionLost: 0 });
    expect(computeWinPercent(stats.totalWon, stats.totalLost)).toBe(100);

    ({ stats, session } = recordLoss(stats, session));
    ({ stats, session } = recordLoss(stats, session));
    ({ stats, session } = recordLoss(stats, session));
    expect(stats).toEqual({
      totalWon: 2,
      totalLost: 3,
      bestWinStreak: 2,
      bestLossStreak: 3,
      currentStreak: -3,
    });
    expect(session).toEqual({ sessionWon: 2, sessionLost: 3 });
    expect(computeWinPercent(stats.totalWon, stats.totalLost)).toBe(40);

    ({ stats, session } = recordWin(stats, session));
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestWinStreak).toBe(2);
    expect(stats.bestLossStreak).toBe(3);

    const cleared = clearAllStats();
    expect(cleared.stats).toEqual(DEFAULT_FREECELL_STATS);
    expect(cleared.session).toEqual(DEFAULT_SESSION_STATS);
  });
});
