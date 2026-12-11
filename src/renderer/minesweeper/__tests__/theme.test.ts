import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MINESWEEPER_SETTINGS,
  MinesweeperEngine,
  recordBestTime,
  sanitizeMinesweeperSettings,
  type CellState,
} from '../../../core/minesweeper';
import { MemoryStorage, createSettingsStore } from '../../../core/storage';
import { drawCellTile } from '../sprites';
import { MINESWEEPER_THEMES, resolvePalette } from '../theme';

function createPixelGridRecorder(size = 16): {
  ctx: CanvasRenderingContext2D;
  grid: string[][];
  countColor: (hex: string) => number;
  nonBackgroundBounds: (ignoreHexes: readonly string[]) => {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
} {
  const grid: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => '#00000000'),
  );
  let currentFill = '#000000';

  const ctx = {
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val: string | CanvasGradient | CanvasPattern) {
      if (typeof val === 'string') {
        currentFill = val.toUpperCase();
      }
    },
    fillRect(x: number, y: number, w: number, h: number) {
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(size, Math.floor(x + w));
      const y1 = Math.min(size, Math.floor(y + h));
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          grid[py]![px] = currentFill;
        }
      }
    },
  } as unknown as CanvasRenderingContext2D;

  const countColor = (hex: string): number => {
    const target = hex.toUpperCase();
    let count = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (grid[y]![x] === target) {
          count++;
        }
      }
    }
    return count;
  };

  const nonBackgroundBounds = (ignoreHexes: readonly string[]) => {
    const ignored = new Set(ignoreHexes.map((h) => h.toUpperCase()));
    let minX = size;
    let maxX = -1;
    let minY = size;
    let maxY = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!ignored.has(grid[y]![x]!)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return { minX, maxX, minY, maxY };
  };

  return { ctx, grid, countColor, nonBackgroundBounds };
}

function makeCell(overrides: Partial<CellState> = {}): CellState {
  return {
    row: 0,
    col: 0,
    hasMine: false,
    revealed: false,
    mark: 'none',
    adjacentMines: 0,
    exploded: false,
    ...overrides,
  };
}

describe('flowers theme, flower sprites, shared engine, and isolated persistence', () => {
  it('calibrates flowers theme palette while keeping mines theme untouched', () => {
    const mines = resolvePalette('mines', true);
    expect(mines.theme.hazardKind).toBe('mine');
    expect(mines.palette.hazardBody).toBe('#000000');
    expect(mines.palette.hazardHighlight).toBe('#FFFFFF');

    const minesMono = resolvePalette('mines', false);
    expect(minesMono.palette).toEqual(MINESWEEPER_THEMES.mines.mono);

    const flowers = resolvePalette('flowers', true);
    expect(flowers.theme.hazardKind).toBe('flower');
    expect(flowers.palette.surface).toBe(mines.palette.surface);
    expect(flowers.palette.bevelLight).toBe(mines.palette.bevelLight);
    expect(flowers.palette.bevelDark).toBe(mines.palette.bevelDark);
    expect(flowers.palette.gridLine).toBe(mines.palette.gridLine);
    expect(flowers.palette.ledBg).toBe(mines.palette.ledBg);
    expect(flowers.palette.ledOn).toBe(mines.palette.ledOn);
    expect(flowers.palette.smileyFace).toBe(mines.palette.smileyFace);
    expect(flowers.palette.flagCloth).toBe(mines.palette.flagCloth);
    expect(flowers.palette.numbers).toEqual(mines.palette.numbers);

    expect(flowers.palette.hazardBody).toBe('#800000');
    expect(flowers.palette.hazardAccent).toBe('#FFFF00');
    expect(flowers.palette.hazardHighlight).toBe('#000080');
    expect(flowers.palette.hazardExplodedBg).toBe('#FF0000');
    expect(flowers.palette.hazardExplodedBody).toBe('#800000');
    expect(flowers.palette.hazardExplodedAccent).toBe('#FFFF00');

    const flowersMono = resolvePalette('flowers', false);
    expect(flowersMono.theme.hazardKind).toBe('flower');
    expect(flowersMono.palette.hazardBody).toBe('#000000');
    expect(flowersMono.palette.hazardAccent).toBe('#FFFFFF');
    expect(flowersMono.palette.hazardHighlight).toBe('#FFFFFF');
    expect(flowersMono.palette.hazardExplodedBg).toBe('#000000');
    expect(flowersMono.palette.hazardExplodedBody).toBe('#FFFFFF');
    expect(flowersMono.palette.hazardExplodedAccent).toBe('#000000');
  });

  it('draws 11x11 8-petal flower rosette in color and monochrome states', () => {
    const { theme: colorTheme, palette: colorPal } = resolvePalette(
      'flowers',
      true,
    );

    // 1. Color normal revealed flower
    const normalRec = createPixelGridRecorder();
    drawCellTile(
      normalRec.ctx,
      0,
      0,
      makeCell({ hasMine: true, revealed: true, exploded: false }),
      'lost',
      false,
      colorTheme.hazardKind,
      colorPal,
    );
    expect(normalRec.nonBackgroundBounds(['#C0C0C0', '#808080'])).toEqual({
      minX: 3,
      maxX: 13,
      minY: 3,
      maxY: 13,
    });
    expect(normalRec.countColor('#800000')).toBe(52);
    expect(normalRec.countColor('#FFFF00')).toBe(40);
    expect(normalRec.countColor('#000080')).toBe(5);

    // 2. Color exploded flower
    const explodedRec = createPixelGridRecorder();
    drawCellTile(
      explodedRec.ctx,
      0,
      0,
      makeCell({ hasMine: true, revealed: true, exploded: true }),
      'lost',
      false,
      colorTheme.hazardKind,
      colorPal,
    );
    expect(explodedRec.countColor('#FF0000')).toBe(128);
    expect(explodedRec.countColor('#808080')).toBe(31);
    expect(explodedRec.countColor('#800000')).toBe(52);
    expect(explodedRec.countColor('#FFFF00')).toBe(40);
    expect(explodedRec.countColor('#000080')).toBe(5);

    // 3. Color wrong flag on loss: flower + red cross overlay
    const wrongFlagRec = createPixelGridRecorder();
    drawCellTile(
      wrongFlagRec.ctx,
      0,
      0,
      makeCell({ hasMine: false, revealed: false, mark: 'flag' }),
      'lost',
      false,
      colorTheme.hazardKind,
      colorPal,
    );
    expect(wrongFlagRec.countColor('#FF0000')).toBeGreaterThan(0);
    expect(wrongFlagRec.countColor('#FFFF00')).toBeGreaterThan(0);
    expect(wrongFlagRec.countColor('#800000')).toBeGreaterThan(0);

    // 4. Mono normal & exploded flowers
    const { theme: monoTheme, palette: monoPal } = resolvePalette(
      'flowers',
      false,
    );

    const monoNormalRec = createPixelGridRecorder();
    drawCellTile(
      monoNormalRec.ctx,
      0,
      0,
      makeCell({ hasMine: true, revealed: true, exploded: false }),
      'lost',
      false,
      monoTheme.hazardKind,
      monoPal,
    );
    expect(monoNormalRec.countColor('#000000')).toBe(31 + 52);
    expect(monoNormalRec.countColor('#FFFFFF')).toBe(256 - (31 + 52));

    const monoExplodedRec = createPixelGridRecorder();
    drawCellTile(
      monoExplodedRec.ctx,
      0,
      0,
      makeCell({ hasMine: true, revealed: true, exploded: true }),
      'lost',
      false,
      monoTheme.hazardKind,
      monoPal,
    );
    expect(monoExplodedRec.countColor('#FFFFFF')).toBe(52);
    expect(monoExplodedRec.countColor('#000000')).toBe(256 - 52);
  });

  it('shares the exact same MinesweeperEngine determinism across both games', () => {
    const minesEngine = new MinesweeperEngine({
      difficulty: 'beginner',
      seed: 0x51a70f10,
    });
    const flowersEngine = new MinesweeperEngine({
      difficulty: 'beginner',
      seed: 0x51a70f10,
    });

    const r1 = minesEngine.reveal(4, 4);
    const r2 = flowersEngine.reveal(4, 4);
    expect(r2).toEqual(r1);
    expect(flowersEngine.getState().cells).toEqual(
      minesEngine.getState().cells,
    );

    // Test chord + loss/win parity using deterministic fixed hazard positions
    const fixedMines = MinesweeperEngine.fromFixedMines(9, 9, [0, 1]);
    const fixedFlowers = MinesweeperEngine.fromFixedMines(9, 9, [0, 1]);
    fixedMines.toggleMark(0, 0);
    fixedFlowers.toggleMark(0, 0);
    fixedMines.reveal(1, 0);
    fixedFlowers.reveal(1, 0);
    const chordMines = fixedMines.chord(1, 0);
    const chordFlowers = fixedFlowers.chord(1, 0);
    expect(chordFlowers).toEqual(chordMines);
    expect(fixedFlowers.getHudSnapshot()).toEqual(fixedMines.getHudSnapshot());
  });

  it('isolates flowerfield settings under colline/games/flowerfield/settings', () => {
    const storage = new MemoryStorage();
    const store = createSettingsStore(storage);

    expect(store.gameKey('flowerfield', 'settings')).toBe(
      'colline/games/flowerfield/settings',
    );
    expect(store.gameKey('minesweeper', 'settings')).toBe(
      'colline/games/minesweeper/settings',
    );

    const flowerSettings = {
      ...DEFAULT_MINESWEEPER_SETTINGS,
      difficulty: 'intermediate' as const,
      colorEnabled: false,
      bestTimes: recordBestTime(
        DEFAULT_MINESWEEPER_SETTINGS.bestTimes,
        'beginner',
        19,
        'Flora',
      ),
    };

    expect(store.writeGame('flowerfield', 'settings', flowerSettings)).toBe(
      true,
    );
    expect(
      storage.getItem('colline/games/flowerfield/settings'),
    ).not.toBeNull();
    expect(storage.getItem('colline/games/minesweeper/settings')).toBeNull();

    expect(
      store.readGame('flowerfield', 'settings', sanitizeMinesweeperSettings),
    ).toEqual(flowerSettings);
    expect(
      store.readGame('minesweeper', 'settings', sanitizeMinesweeperSettings),
    ).toEqual(DEFAULT_MINESWEEPER_SETTINGS);

    const minesSettings = {
      ...DEFAULT_MINESWEEPER_SETTINGS,
      difficulty: 'expert' as const,
      bestTimes: recordBestTime(
        DEFAULT_MINESWEEPER_SETTINGS.bestTimes,
        'expert',
        77,
        'Max',
      ),
    };
    expect(store.writeGame('minesweeper', 'settings', minesSettings)).toBe(
      true,
    );
    expect(
      store.readGame('flowerfield', 'settings', sanitizeMinesweeperSettings),
    ).toEqual(flowerSettings);
    expect(
      store.readGame('minesweeper', 'settings', sanitizeMinesweeperSettings),
    ).toEqual(minesSettings);
  });
});
