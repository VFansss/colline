import { describe, expect, it } from 'vitest';
import { MemoryStorage, createSettingsStore } from '../../storage';
import {
  DEFAULT_BEST_TIME_SECONDS,
  DEFAULT_MINESWEEPER_SETTINGS,
  isNewBestTime,
  recordBestTime,
  resetBestTimes,
  sanitizeMinesweeperSettings,
} from '../settings';

describe('minesweeper settings & best times', () => {
  it('sanitizes corrupt or invalid payloads field-by-field', () => {
    expect(sanitizeMinesweeperSettings(null)).toEqual(
      DEFAULT_MINESWEEPER_SETTINGS,
    );
    expect(sanitizeMinesweeperSettings('corrupt')).toEqual(
      DEFAULT_MINESWEEPER_SETTINGS,
    );

    const sanitized = sanitizeMinesweeperSettings({
      version: 99,
      difficulty: 'nightmare',
      custom: { rows: 2, cols: 99, mines: 9999 },
      marksEnabled: 'yes',
      colorEnabled: false,
      bestTimes: {
        beginner: { seconds: 0, name: '   Alice   ' },
        intermediate: { seconds: 42.9, name: 'X'.repeat(80) },
        expert: { seconds: 5000, name: 123 },
      },
    });

    expect(sanitized).toEqual({
      version: 1,
      difficulty: 'beginner',
      custom: { rows: 9, cols: 30, mines: 232 },
      marksEnabled: true,
      colorEnabled: false,
      bestTimes: {
        beginner: { seconds: 1, name: 'Alice' },
        intermediate: { seconds: 42, name: 'X'.repeat(32) },
        expert: { seconds: DEFAULT_BEST_TIME_SECONDS, name: '' },
      },
    });
  });

  it('detects new best times strictly below current preset best and ignores custom', () => {
    const base = DEFAULT_MINESWEEPER_SETTINGS.bestTimes;
    expect(isNewBestTime(base, 'beginner', 998)).toBe(true);
    expect(isNewBestTime(base, 'beginner', 999)).toBe(false);
    expect(isNewBestTime(base, 'beginner', 0)).toBe(false);
    expect(isNewBestTime(base, 'custom', 12)).toBe(false);

    const updated = recordBestTime(base, 'intermediate', 55, '  Alex  ');
    expect(updated.intermediate).toEqual({ seconds: 55, name: 'Alex' });
    expect(isNewBestTime(updated, 'intermediate', 55)).toBe(false);
    expect(isNewBestTime(updated, 'intermediate', 54)).toBe(true);

    expect(resetBestTimes()).toEqual(DEFAULT_MINESWEEPER_SETTINGS.bestTimes);
  });

  it('persists cleanly via SettingsStore under colline/games/minesweeper/settings', () => {
    const store = createSettingsStore(new MemoryStorage());
    const next = {
      ...DEFAULT_MINESWEEPER_SETTINGS,
      difficulty: 'expert' as const,
      custom: { rows: 12, cols: 18, mines: 45 },
      marksEnabled: false,
      colorEnabled: false,
      bestTimes: recordBestTime(
        DEFAULT_MINESWEEPER_SETTINGS.bestTimes,
        'beginner',
        14,
        'Ada',
      ),
    };

    expect(store.writeGame('minesweeper', 'settings', next)).toBe(true);
    expect(
      store.readGame('minesweeper', 'settings', sanitizeMinesweeperSettings),
    ).toEqual(next);
  });
});
