import {
  clampBoardConfig,
  computeAdjacentCounts,
  getNeighborIndices,
  placeMines,
} from './rules';
import {
  MAX_COLS,
  MAX_ROWS,
  MAX_TIMER_SECONDS,
  MIN_COLS,
  MIN_ROWS,
  PRESET_CONFIGS,
  type BoardConfig,
  type CellMark,
  type CellState,
  type DifficultyId,
  type GameStatus,
  type MinesweeperHudSnapshot,
  type MinesweeperState,
  type RevealResult,
} from './types';

export interface MinesweeperEngineOptions {
  readonly difficulty?: DifficultyId;
  readonly custom?: BoardConfig;
  readonly marksEnabled?: boolean;
  readonly seed?: number;
}

function resolveBoardConfig(
  difficulty: DifficultyId,
  custom?: BoardConfig,
): BoardConfig {
  if (difficulty !== 'custom') {
    return PRESET_CONFIGS[difficulty];
  }
  const fallback = PRESET_CONFIGS.beginner;
  return clampBoardConfig(
    custom?.rows ?? fallback.rows,
    custom?.cols ?? fallback.cols,
    custom?.mines ?? fallback.mines,
  );
}

export class MinesweeperEngine {
  private difficulty: DifficultyId;
  private config: BoardConfig;
  private marksEnabled: boolean;
  private seed: number;

  private status: GameStatus = 'ready';
  private elapsedSeconds = 0;
  private flaggedCount = 0;
  private revealedCount = 0;
  private minesGenerated = false;

  private mines: Uint8Array;
  private adjacent: Uint8Array;
  private revealed: Uint8Array;
  private exploded: Uint8Array;
  private marks: CellMark[];

  constructor(options: MinesweeperEngineOptions = {}) {
    this.difficulty = options.difficulty ?? 'beginner';
    this.config = resolveBoardConfig(this.difficulty, options.custom);
    this.marksEnabled = options.marksEnabled ?? true;
    this.seed = ((options.seed ?? 1) | 0) >>> 0;

    const total = Math.imul(this.config.rows, this.config.cols) | 0;
    this.mines = new Uint8Array(total);
    this.adjacent = new Uint8Array(total);
    this.revealed = new Uint8Array(total);
    this.exploded = new Uint8Array(total);
    this.marks = new Array<CellMark>(total).fill('none');
  }

  /**
   * Builds a deterministic engine with pre-placed mines for unit testing.
   */
  static fromFixedMines(
    rows: number,
    cols: number,
    mineIndices: readonly number[],
    options: Omit<MinesweeperEngineOptions, 'custom'> = {},
  ): MinesweeperEngine {
    const clampedRows = Math.max(MIN_ROWS, Math.min(MAX_ROWS, rows | 0));
    const clampedCols = Math.max(MIN_COLS, Math.min(MAX_COLS, cols | 0));
    const total = Math.imul(clampedRows, clampedCols) | 0;
    const mines = new Uint8Array(total);
    let mineCount = 0;

    for (const rawIdx of mineIndices) {
      const idx = rawIdx | 0;
      if (idx >= 0 && idx < total && (mines[idx] ?? 0) === 0) {
        mines[idx] = 1;
        mineCount = (mineCount + 1) | 0;
      }
    }

    const engine = new MinesweeperEngine({
      difficulty: options.difficulty ?? 'custom',
      custom: { rows: clampedRows, cols: clampedCols, mines: mineCount },
      marksEnabled: options.marksEnabled ?? true,
      seed: options.seed ?? 1,
    });
    // Preserve exact mineCount (even if < MIN_MINES for focused test fixtures)
    engine.config = { rows: clampedRows, cols: clampedCols, mines: mineCount };
    engine.mines = mines;
    engine.adjacent = computeAdjacentCounts(clampedRows, clampedCols, mines);
    engine.minesGenerated = true;
    return engine;
  }

  newGame(seed?: number): void {
    if (seed !== undefined) {
      this.seed = (seed | 0) >>> 0;
    } else {
      this.seed = (this.seed + 1) >>> 0;
    }

    const total = Math.imul(this.config.rows, this.config.cols) | 0;
    this.status = 'ready';
    this.elapsedSeconds = 0;
    this.flaggedCount = 0;
    this.revealedCount = 0;
    this.minesGenerated = false;
    this.mines = new Uint8Array(total);
    this.adjacent = new Uint8Array(total);
    this.revealed = new Uint8Array(total);
    this.exploded = new Uint8Array(total);
    this.marks = new Array<CellMark>(total).fill('none');
  }

  setDifficulty(
    difficulty: DifficultyId,
    custom?: BoardConfig,
    seed?: number,
  ): void {
    this.difficulty = difficulty;
    this.config = resolveBoardConfig(difficulty, custom);
    this.newGame(seed);
  }

  setMarksEnabled(enabled: boolean): void {
    this.marksEnabled = enabled;
  }

  getConfig(): BoardConfig {
    return this.config;
  }

  getCell(row: number, col: number): CellState | null {
    if (!this.inBounds(row, col)) {
      return null;
    }
    const idx = this.toIndex(row, col);
    return {
      row: row | 0,
      col: col | 0,
      hasMine: (this.mines[idx] ?? 0) !== 0,
      revealed: (this.revealed[idx] ?? 0) !== 0,
      mark: this.marks[idx] ?? 'none',
      adjacentMines: this.adjacent[idx] ?? 0,
      exploded: (this.exploded[idx] ?? 0) !== 0,
    };
  }

  getChordPreviewIndices(row: number, col: number): number[] {
    if (!this.inBounds(row, col)) {
      return [];
    }
    if (this.status !== 'ready' && this.status !== 'playing') {
      return [];
    }
    const result: number[] = [];
    const r0 = row | 0;
    const c0 = col | 0;
    for (let dr = -1; dr <= 1; dr++) {
      const nr = (r0 + dr) | 0;
      if (nr < 0 || nr >= this.config.rows) {
        continue;
      }
      for (let dc = -1; dc <= 1; dc++) {
        const nc = (c0 + dc) | 0;
        if (nc < 0 || nc >= this.config.cols) {
          continue;
        }
        const idx = this.toIndex(nr, nc);
        if ((this.revealed[idx] ?? 0) === 0 && this.marks[idx] !== 'flag') {
          result.push(idx);
        }
      }
    }
    return result;
  }

  toggleMark(row: number, col: number): boolean {
    if (!this.inBounds(row, col)) {
      return false;
    }
    if (this.status !== 'ready' && this.status !== 'playing') {
      return false;
    }
    const idx = this.toIndex(row, col);
    if ((this.revealed[idx] ?? 0) !== 0) {
      return false;
    }

    const current = this.marks[idx] ?? 'none';
    if (current === 'none') {
      this.marks[idx] = 'flag';
      this.flaggedCount = (this.flaggedCount + 1) | 0;
    } else if (current === 'flag') {
      this.flaggedCount = (this.flaggedCount - 1) | 0;
      this.marks[idx] = this.marksEnabled ? 'question' : 'none';
    } else {
      this.marks[idx] = 'none';
    }
    return true;
  }

  reveal(row: number, col: number): RevealResult {
    if (
      !this.inBounds(row, col) ||
      (this.status !== 'ready' && this.status !== 'playing')
    ) {
      return {
        changed: false,
        revealedIndices: [],
        status: this.status,
        firstMove: false,
      };
    }

    const idx = this.toIndex(row, col);
    if ((this.revealed[idx] ?? 0) !== 0 || this.marks[idx] === 'flag') {
      return {
        changed: false,
        revealedIndices: [],
        status: this.status,
        firstMove: false,
      };
    }

    let firstMove = false;
    if (!this.minesGenerated) {
      this.mines = placeMines(
        this.config.rows,
        this.config.cols,
        this.config.mines,
        idx,
        this.seed,
      );
      this.adjacent = computeAdjacentCounts(
        this.config.rows,
        this.config.cols,
        this.mines,
      );
      this.minesGenerated = true;
    }

    if (this.status === 'ready') {
      firstMove = true;
      this.status = 'playing';
      this.elapsedSeconds = 1;
    }

    if ((this.mines[idx] ?? 0) !== 0) {
      this.triggerLoss([idx]);
      return {
        changed: true,
        revealedIndices: [idx],
        status: this.status,
        firstMove,
      };
    }

    const revealedIndices = this.floodReveal([idx]);
    this.checkWin();

    return {
      changed: revealedIndices.length > 0,
      revealedIndices,
      status: this.status,
      firstMove,
    };
  }

  chord(row: number, col: number): RevealResult {
    if (!this.inBounds(row, col) || this.status !== 'playing') {
      return {
        changed: false,
        revealedIndices: [],
        status: this.status,
        firstMove: false,
      };
    }

    const idx = this.toIndex(row, col);
    const adj = this.adjacent[idx] ?? 0;
    if ((this.revealed[idx] ?? 0) === 0 || adj <= 0) {
      return {
        changed: false,
        revealedIndices: [],
        status: this.status,
        firstMove: false,
      };
    }

    const neighbors = getNeighborIndices(
      row,
      col,
      this.config.rows,
      this.config.cols,
    );
    let neighborFlags = 0;
    const unflaggedHidden: number[] = [];

    for (const nIdx of neighbors) {
      if (this.marks[nIdx] === 'flag') {
        neighborFlags = (neighborFlags + 1) | 0;
      } else if ((this.revealed[nIdx] ?? 0) === 0) {
        unflaggedHidden.push(nIdx);
      }
    }

    if (neighborFlags !== adj || unflaggedHidden.length === 0) {
      return {
        changed: false,
        revealedIndices: [],
        status: this.status,
        firstMove: false,
      };
    }

    const hitMines: number[] = [];
    for (const targetIdx of unflaggedHidden) {
      if ((this.mines[targetIdx] ?? 0) !== 0) {
        hitMines.push(targetIdx);
      }
    }

    if (hitMines.length > 0) {
      this.triggerLoss(hitMines);
      return {
        changed: true,
        revealedIndices: hitMines,
        status: this.status,
        firstMove: false,
      };
    }

    const revealedIndices = this.floodReveal(unflaggedHidden);
    this.checkWin();

    return {
      changed: revealedIndices.length > 0,
      revealedIndices,
      status: this.status,
      firstMove: false,
    };
  }

  tickSecond(): boolean {
    if (this.status !== 'playing' || this.elapsedSeconds >= MAX_TIMER_SECONDS) {
      return false;
    }
    this.elapsedSeconds = (this.elapsedSeconds + 1) | 0;
    return true;
  }

  getHudSnapshot(): MinesweeperHudSnapshot {
    return {
      difficulty: this.difficulty,
      rows: this.config.rows,
      cols: this.config.cols,
      mineCount: this.config.mines,
      remainingMines: (this.config.mines - this.flaggedCount) | 0,
      status: this.status,
      elapsedSeconds: this.elapsedSeconds,
      flaggedCount: this.flaggedCount,
      revealedCount: this.revealedCount,
      marksEnabled: this.marksEnabled,
    };
  }

  getState(): MinesweeperState {
    const total = Math.imul(this.config.rows, this.config.cols) | 0;
    const cells: CellState[] = new Array<CellState>(total);
    for (let r = 0; r < this.config.rows; r++) {
      const rowBase = Math.imul(r, this.config.cols) | 0;
      for (let c = 0; c < this.config.cols; c++) {
        const idx = (rowBase + c) | 0;
        cells[idx] = {
          row: r,
          col: c,
          hasMine: (this.mines[idx] ?? 0) !== 0,
          revealed: (this.revealed[idx] ?? 0) !== 0,
          mark: this.marks[idx] ?? 'none',
          adjacentMines: this.adjacent[idx] ?? 0,
          exploded: (this.exploded[idx] ?? 0) !== 0,
        };
      }
    }
    return {
      difficulty: this.difficulty,
      rows: this.config.rows,
      cols: this.config.cols,
      mineCount: this.config.mines,
      status: this.status,
      elapsedSeconds: this.elapsedSeconds,
      flaggedCount: this.flaggedCount,
      revealedCount: this.revealedCount,
      marksEnabled: this.marksEnabled,
      cells,
    };
  }

  private inBounds(row: number, col: number): boolean {
    return (
      Number.isInteger(row) &&
      Number.isInteger(col) &&
      row >= 0 &&
      row < this.config.rows &&
      col >= 0 &&
      col < this.config.cols
    );
  }

  private toIndex(row: number, col: number): number {
    return (Math.imul(row | 0, this.config.cols) + (col | 0)) | 0;
  }

  private floodReveal(startIndices: readonly number[]): number[] {
    const queue: number[] = [];
    const revealedIndices: number[] = [];

    for (const startIdx of startIndices) {
      if (
        (this.revealed[startIdx] ?? 0) === 0 &&
        this.marks[startIdx] !== 'flag' &&
        (this.mines[startIdx] ?? 0) === 0
      ) {
        this.revealed[startIdx] = 1;
        this.marks[startIdx] = 'none';
        queue.push(startIdx);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++]!;
      this.revealedCount = (this.revealedCount + 1) | 0;
      revealedIndices.push(cur);

      if ((this.adjacent[cur] ?? 0) === 0) {
        const r = Math.floor(cur / this.config.cols) | 0;
        const c = (cur % this.config.cols) | 0;
        for (const nIdx of getNeighborIndices(
          r,
          c,
          this.config.rows,
          this.config.cols,
        )) {
          if (
            (this.revealed[nIdx] ?? 0) === 0 &&
            this.marks[nIdx] !== 'flag' &&
            (this.mines[nIdx] ?? 0) === 0
          ) {
            this.revealed[nIdx] = 1;
            this.marks[nIdx] = 'none';
            queue.push(nIdx);
          }
        }
      }
    }

    return revealedIndices;
  }

  private triggerLoss(explodedIndices: readonly number[]): void {
    for (const idx of explodedIndices) {
      this.exploded[idx] = 1;
      this.revealed[idx] = 1;
      this.marks[idx] = 'none';
    }

    const total = Math.imul(this.config.rows, this.config.cols) | 0;
    for (let i = 0; i < total; i++) {
      if ((this.mines[i] ?? 0) !== 0 && this.marks[i] !== 'flag') {
        this.revealed[i] = 1;
        this.marks[i] = 'none';
      }
    }

    this.status = 'lost';
  }

  private checkWin(): void {
    const total = Math.imul(this.config.rows, this.config.cols) | 0;
    const safeTotal = (total - this.config.mines) | 0;
    if (this.revealedCount !== safeTotal) {
      return;
    }

    for (let i = 0; i < total; i++) {
      if ((this.mines[i] ?? 0) !== 0 && this.marks[i] !== 'flag') {
        this.marks[i] = 'flag';
        this.flaggedCount = (this.flaggedCount + 1) | 0;
      }
    }

    this.status = 'won';
  }
}
