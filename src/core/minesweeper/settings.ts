import { clampBoardConfig } from './rules';
import {
  MAX_TIMER_SECONDS,
  PRESET_CONFIGS,
  type BoardConfig,
  type DifficultyId,
  type PresetDifficulty,
} from './types';

export interface BestTimeEntry {
  readonly seconds: number;
  readonly name: string;
}

export interface BestTimesTable {
  readonly beginner: BestTimeEntry;
  readonly intermediate: BestTimeEntry;
  readonly expert: BestTimeEntry;
}

export interface MinesweeperSettings {
  readonly version: 1;
  readonly difficulty: DifficultyId;
  readonly custom: BoardConfig;
  readonly marksEnabled: boolean;
  readonly colorEnabled: boolean;
  readonly bestTimes: BestTimesTable;
}

export const DEFAULT_BEST_TIME_SECONDS = MAX_TIMER_SECONDS;
export const MAX_PLAYER_NAME_LENGTH = 32;

export const DEFAULT_BEST_TIMES: BestTimesTable = {
  beginner: { seconds: DEFAULT_BEST_TIME_SECONDS, name: '' },
  intermediate: { seconds: DEFAULT_BEST_TIME_SECONDS, name: '' },
  expert: { seconds: DEFAULT_BEST_TIME_SECONDS, name: '' },
};

export const DEFAULT_MINESWEEPER_SETTINGS: MinesweeperSettings = {
  version: 1,
  difficulty: 'beginner',
  custom: { ...PRESET_CONFIGS.beginner },
  marksEnabled: true,
  colorEnabled: true,
  bestTimes: {
    beginner: { ...DEFAULT_BEST_TIMES.beginner },
    intermediate: { ...DEFAULT_BEST_TIMES.intermediate },
    expert: { ...DEFAULT_BEST_TIMES.expert },
  },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeBestTimeEntry(raw: unknown): BestTimeEntry {
  if (!isPlainObject(raw)) {
    return { seconds: DEFAULT_BEST_TIME_SECONDS, name: '' };
  }
  const seconds =
    typeof raw.seconds === 'number' && Number.isFinite(raw.seconds)
      ? Math.max(
          1,
          Math.min(DEFAULT_BEST_TIME_SECONDS, Math.trunc(raw.seconds) | 0),
        )
      : DEFAULT_BEST_TIME_SECONDS;
  const name =
    typeof raw.name === 'string'
      ? raw.name.trim().slice(0, MAX_PLAYER_NAME_LENGTH)
      : '';
  return { seconds, name };
}

export function sanitizeMinesweeperSettings(raw: unknown): MinesweeperSettings {
  const obj = isPlainObject(raw) ? raw : {};

  const difficulty: DifficultyId =
    obj.difficulty === 'beginner' ||
    obj.difficulty === 'intermediate' ||
    obj.difficulty === 'expert' ||
    obj.difficulty === 'custom'
      ? obj.difficulty
      : DEFAULT_MINESWEEPER_SETTINGS.difficulty;

  const rawCustom = isPlainObject(obj.custom) ? obj.custom : {};
  const custom = clampBoardConfig(
    typeof rawCustom.rows === 'number'
      ? rawCustom.rows
      : DEFAULT_MINESWEEPER_SETTINGS.custom.rows,
    typeof rawCustom.cols === 'number'
      ? rawCustom.cols
      : DEFAULT_MINESWEEPER_SETTINGS.custom.cols,
    typeof rawCustom.mines === 'number'
      ? rawCustom.mines
      : DEFAULT_MINESWEEPER_SETTINGS.custom.mines,
  );

  const marksEnabled =
    typeof obj.marksEnabled === 'boolean'
      ? obj.marksEnabled
      : DEFAULT_MINESWEEPER_SETTINGS.marksEnabled;

  const colorEnabled =
    typeof obj.colorEnabled === 'boolean'
      ? obj.colorEnabled
      : DEFAULT_MINESWEEPER_SETTINGS.colorEnabled;

  const rawBest = isPlainObject(obj.bestTimes) ? obj.bestTimes : {};
  const bestTimes: BestTimesTable = {
    beginner: sanitizeBestTimeEntry(rawBest.beginner),
    intermediate: sanitizeBestTimeEntry(rawBest.intermediate),
    expert: sanitizeBestTimeEntry(rawBest.expert),
  };

  return {
    version: 1,
    difficulty,
    custom,
    marksEnabled,
    colorEnabled,
    bestTimes,
  };
}

export function isPresetDifficulty(
  difficulty: DifficultyId,
): difficulty is PresetDifficulty {
  return (
    difficulty === 'beginner' ||
    difficulty === 'intermediate' ||
    difficulty === 'expert'
  );
}

export function isNewBestTime(
  bestTimes: BestTimesTable,
  difficulty: DifficultyId,
  elapsedSeconds: number,
): difficulty is PresetDifficulty {
  if (!isPresetDifficulty(difficulty)) {
    return false;
  }
  if (!Number.isFinite(elapsedSeconds)) {
    return false;
  }
  const sec = Math.trunc(elapsedSeconds) | 0;
  return sec >= 1 && sec < bestTimes[difficulty].seconds;
}

export function recordBestTime(
  bestTimes: BestTimesTable,
  difficulty: PresetDifficulty,
  elapsedSeconds: number,
  name: string,
): BestTimesTable {
  const sec = Math.max(
    1,
    Math.min(DEFAULT_BEST_TIME_SECONDS, Math.trunc(elapsedSeconds) | 0),
  );
  const cleanName = name.trim().slice(0, MAX_PLAYER_NAME_LENGTH);
  return {
    ...bestTimes,
    [difficulty]: {
      seconds: sec,
      name: cleanName,
    },
  };
}

export function resetBestTimes(): BestTimesTable {
  return {
    beginner: { ...DEFAULT_BEST_TIMES.beginner },
    intermediate: { ...DEFAULT_BEST_TIMES.intermediate },
    expert: { ...DEFAULT_BEST_TIMES.expert },
  };
}
