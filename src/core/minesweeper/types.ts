export type DifficultyId = 'beginner' | 'intermediate' | 'expert' | 'custom';
export type PresetDifficulty = 'beginner' | 'intermediate' | 'expert';
export type GameStatus = 'ready' | 'playing' | 'won' | 'lost';
export type CellMark = 'none' | 'flag' | 'question';

export interface BoardConfig {
  readonly rows: number;
  readonly cols: number;
  readonly mines: number;
}

export interface CellState {
  readonly row: number;
  readonly col: number;
  readonly hasMine: boolean;
  readonly revealed: boolean;
  readonly mark: CellMark;
  readonly adjacentMines: number;
  readonly exploded: boolean;
}

export interface MinesweeperState {
  readonly difficulty: DifficultyId;
  readonly rows: number;
  readonly cols: number;
  readonly mineCount: number;
  readonly status: GameStatus;
  readonly elapsedSeconds: number;
  readonly flaggedCount: number;
  readonly revealedCount: number;
  readonly marksEnabled: boolean;
  readonly cells: readonly CellState[];
}

export interface MinesweeperHudSnapshot {
  readonly difficulty: DifficultyId;
  readonly rows: number;
  readonly cols: number;
  readonly mineCount: number;
  readonly remainingMines: number;
  readonly status: GameStatus;
  readonly elapsedSeconds: number;
  readonly flaggedCount: number;
  readonly revealedCount: number;
  readonly marksEnabled: boolean;
}

export interface RevealResult {
  readonly changed: boolean;
  readonly revealedIndices: readonly number[];
  readonly status: GameStatus;
  readonly firstMove: boolean;
}

export const MIN_ROWS = 9;
export const MAX_ROWS = 24;
export const MIN_COLS = 9;
export const MAX_COLS = 30;
export const MIN_MINES = 10;
export const MAX_TIMER_SECONDS = 999;
export const MIN_DISPLAY_MINES = -99;
export const MAX_DISPLAY_MINES = 999;

export const PRESET_CONFIGS: Readonly<Record<PresetDifficulty, BoardConfig>> = {
  beginner: { rows: 9, cols: 9, mines: 10 },
  intermediate: { rows: 16, cols: 16, mines: 40 },
  expert: { rows: 16, cols: 30, mines: 99 },
};
