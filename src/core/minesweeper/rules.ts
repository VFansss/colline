import { createPrng } from './prng';
import {
  MAX_COLS,
  MAX_DISPLAY_MINES,
  MAX_ROWS,
  MIN_COLS,
  MIN_DISPLAY_MINES,
  MIN_MINES,
  MIN_ROWS,
  type BoardConfig,
} from './types';

function clampInt(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback | 0;
  }
  const truncated = Math.trunc(value);
  if (truncated <= min) {
    return min | 0;
  }
  if (truncated >= max) {
    return max | 0;
  }
  return truncated | 0;
}

export function maxMinesForBoard(rows: number, cols: number): number {
  const r = clampInt(rows, 2, MAX_ROWS, MIN_ROWS);
  const c = clampInt(cols, 2, MAX_COLS, MIN_COLS);
  return Math.imul((r - 1) | 0, (c - 1) | 0) | 0;
}

export function clampBoardConfig(
  rows: number,
  cols: number,
  mines: number,
): BoardConfig {
  const clampedRows = clampInt(rows, MIN_ROWS, MAX_ROWS, MIN_ROWS);
  const clampedCols = clampInt(cols, MIN_COLS, MAX_COLS, MIN_COLS);
  const maxMines = maxMinesForBoard(clampedRows, clampedCols);
  const clampedMines = clampInt(mines, MIN_MINES, maxMines, MIN_MINES);
  return {
    rows: clampedRows,
    cols: clampedCols,
    mines: clampedMines,
  };
}

export function getNeighborIndices(
  row: number,
  col: number,
  rows: number,
  cols: number,
): number[] {
  const result: number[] = [];
  const r0 = row | 0;
  const c0 = col | 0;
  const maxR = rows | 0;
  const maxC = cols | 0;

  for (let dr = -1; dr <= 1; dr++) {
    const nr = (r0 + dr) | 0;
    if (nr < 0 || nr >= maxR) {
      continue;
    }
    const rowBase = Math.imul(nr, maxC) | 0;
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) {
        continue;
      }
      const nc = (c0 + dc) | 0;
      if (nc >= 0 && nc < maxC) {
        result.push((rowBase + nc) | 0);
      }
    }
  }
  return result;
}

/**
 * Places `mineCount` mines deterministically across all cells except `safeIndex`
 * using partial Fisher-Yates so first-click safety holds even at max density.
 */
export function placeMines(
  rows: number,
  cols: number,
  mineCount: number,
  safeIndex: number,
  seed: number,
): Uint8Array {
  const total = Math.imul(rows | 0, cols | 0) | 0;
  const mines = new Uint8Array(total);
  const pool = new Int32Array(Math.max(0, total - 1));

  let writeIdx = 0;
  for (let i = 0; i < total; i++) {
    if (i !== safeIndex) {
      pool[writeIdx++] = i;
    }
  }

  const targetCount = Math.min(Math.max(0, mineCount | 0), pool.length);
  const rng = createPrng(seed);

  for (let i = 0; i < targetCount; i++) {
    const remaining = (pool.length - i) | 0;
    const swapIdx = (i + rng.nextInt(remaining)) | 0;
    const chosen = pool[swapIdx] ?? 0;
    pool[swapIdx] = pool[i] ?? 0;
    pool[i] = chosen;
    mines[chosen] = 1;
  }

  return mines;
}

export function computeAdjacentCounts(
  rows: number,
  cols: number,
  mines: Uint8Array,
): Uint8Array {
  const total = Math.imul(rows | 0, cols | 0) | 0;
  const counts = new Uint8Array(total);

  for (let r = 0; r < rows; r++) {
    const rowBase = Math.imul(r, cols) | 0;
    for (let c = 0; c < cols; c++) {
      const idx = (rowBase + c) | 0;
      if ((mines[idx] ?? 0) !== 0) {
        continue;
      }
      let adjacent = 0;
      for (const nIdx of getNeighborIndices(r, c, rows, cols)) {
        if ((mines[nIdx] ?? 0) !== 0) {
          adjacent = (adjacent + 1) | 0;
        }
      }
      counts[idx] = adjacent;
    }
  }

  return counts;
}

export function formatCounterDigits(value: number): [string, string, string] {
  const clamped = clampInt(value, MIN_DISPLAY_MINES, MAX_DISPLAY_MINES, 0);
  if (clamped < 0) {
    const abs = (-clamped) | 0;
    const tens = ((abs / 10) | 0) % 10;
    const ones = abs % 10;
    return ['-', String(tens), String(ones)];
  }
  const hundreds = ((clamped / 100) | 0) % 10;
  const tens = ((clamped / 10) | 0) % 10;
  const ones = clamped % 10;
  return [String(hundreds), String(tens), String(ones)];
}
