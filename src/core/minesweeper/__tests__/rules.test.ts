import { describe, expect, it } from 'vitest';
import {
  clampBoardConfig,
  computeAdjacentCounts,
  formatCounterDigits,
  getNeighborIndices,
  maxMinesForBoard,
  placeMines,
} from '../rules';

describe('minesweeper rules & clamping', () => {
  it('computes max mines as (rows - 1) * (cols - 1)', () => {
    expect(maxMinesForBoard(9, 9)).toBe(64);
    expect(maxMinesForBoard(10, 10)).toBe(81);
    expect(maxMinesForBoard(24, 30)).toBe(667);
  });

  it('clamps custom board configs to exact reference bounds', () => {
    expect(clampBoardConfig(1, 1, 1)).toEqual({ rows: 9, cols: 9, mines: 10 });
    expect(clampBoardConfig(99, 99, 9999)).toEqual({
      rows: 24,
      cols: 30,
      mines: 667,
    });
    expect(clampBoardConfig(9, 9, 99)).toEqual({ rows: 9, cols: 9, mines: 64 });
    expect(clampBoardConfig(10, 10, 99)).toEqual({
      rows: 10,
      cols: 10,
      mines: 81,
    });
    expect(clampBoardConfig(Number.NaN, Infinity, -Infinity)).toEqual({
      rows: 9,
      cols: 9,
      mines: 10,
    });
    expect(clampBoardConfig(16.8, 20.4, 55.9)).toEqual({
      rows: 16,
      cols: 20,
      mines: 55,
    });
  });

  it('enumerates corner, edge, and interior neighbors cleanly', () => {
    expect(getNeighborIndices(0, 0, 9, 9)).toEqual([1, 9, 10]);
    expect(getNeighborIndices(8, 8, 9, 9)).toEqual([70, 71, 79]);
    expect(getNeighborIndices(0, 4, 9, 9)).toEqual([3, 5, 12, 13, 14]);
    expect(getNeighborIndices(4, 4, 9, 9)).toHaveLength(8);
  });

  it('places exact mine count deterministically while keeping safeIndex mine-free', () => {
    for (let seed = 0; seed < 50; seed++) {
      const safeIndex = seed % (24 * 30);
      const mines = placeMines(24, 30, 667, safeIndex, seed);
      expect(mines[safeIndex]).toBe(0);

      let total = 0;
      for (let i = 0; i < mines.length; i++) {
        total += mines[i] ?? 0;
      }
      expect(total).toBe(667);
    }

    const a = placeMines(16, 16, 40, 120, 98765);
    const b = placeMines(16, 16, 40, 120, 98765);
    expect(a).toEqual(b);
  });

  it('computes adjacent mine counts accurately', () => {
    const mines = new Uint8Array(9 * 9);
    mines[0] = 1; // (0,0)
    mines[2] = 1; // (0,2)
    mines[19] = 1; // (2,1)
    const counts = computeAdjacentCounts(9, 9, mines);
    expect(counts[1]).toBe(2); // (0,1)
    expect(counts[10]).toBe(3); // (1,1)
    expect(counts[40]).toBe(0); // (4,4)
  });

  it('formats LED 3-digit counter including negative values and clamping', () => {
    expect(formatCounterDigits(0)).toEqual(['0', '0', '0']);
    expect(formatCounterDigits(10)).toEqual(['0', '1', '0']);
    expect(formatCounterDigits(999)).toEqual(['9', '9', '9']);
    expect(formatCounterDigits(1450)).toEqual(['9', '9', '9']);
    expect(formatCounterDigits(-1)).toEqual(['-', '0', '1']);
    expect(formatCounterDigits(-99)).toEqual(['-', '9', '9']);
    expect(formatCounterDigits(-250)).toEqual(['-', '9', '9']);
  });
});
