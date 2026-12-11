import { shuffleSpiderDeck } from './prng';
import {
  canDealStockRow,
  canDropRun,
  findAvailableHints,
  findBestAutoMoveTarget,
  findCompletedRunStart,
  isMovableRun,
} from './rules';
import {
  DEFAULT_SPIDER_SETTINGS,
  sanitizeSpiderDifficulty,
  sanitizeSpiderOptions,
  sanitizeSpiderSavedGame,
  sanitizeSpiderSettings,
} from './settings';
import type {
  SpiderCard,
  SpiderCompletedRun,
  SpiderDealResult,
  SpiderDifficulty,
  SpiderDifficultyStats,
  SpiderGameState,
  SpiderHint,
  SpiderHudSnapshot,
  SpiderMoveResult,
  SpiderOptions,
  SpiderSerializedGame,
  SpiderSettings,
  SpiderStats,
  SpiderTableauCard,
  SpiderUndoEntry,
} from './types';

function cloneStats(stats: SpiderStats): Record<SpiderDifficulty, SpiderDifficultyStats> {
  return {
    1: { ...stats[1] },
    2: { ...stats[2] },
    4: { ...stats[4] },
  };
}

function emptyDifficultyStats(): SpiderDifficultyStats {
  return {
    wins: 0,
    losses: 0,
    highScore: 0,
    maxWinStreak: 0,
    maxLossStreak: 0,
    currentStreak: 0,
  };
}

export class SpiderEngine {
  private difficulty: SpiderDifficulty;
  private seed: number;
  private options: SpiderOptions;
  private stats: Record<SpiderDifficulty, SpiderDifficultyStats>;
  private tableau: SpiderTableauCard[][] = [];
  private stock: SpiderCard[] = [];
  private completedRuns: SpiderCompletedRun[] = [];
  private undoStack: SpiderUndoEntry[] = [];
  private score = 500;
  private moves = 0;
  private won = false;
  private outcomeRecorded = false;
  private lastWinNewHighScore = false;
  private hintCursor = 0;

  constructor(
    initialSettings: Partial<SpiderSettings> = DEFAULT_SPIDER_SETTINGS,
    seed: number = Date.now() | 0,
  ) {
    const sanitized = sanitizeSpiderSettings(initialSettings);
    this.difficulty = sanitized.difficulty;
    this.options = sanitized.options;
    this.stats = cloneStats(sanitized.stats);
    this.seed = seed | 0;
    this.dealInternal(this.difficulty, this.seed);
  }

  private dealInternal(difficulty: SpiderDifficulty, seed: number): void {
    const deck = shuffleSpiderDeck(difficulty, seed);
    const tableau: SpiderTableauCard[][] = Array.from({ length: 10 }, () => []);

    let idx = 0;
    for (let col = 0; col < 10; col++) {
      const count = col < 4 ? 6 : 5;
      const column = tableau[col]!;
      for (let i = 0; i < count; i++) {
        column.push({
          card: deck[idx]!,
          faceUp: i === count - 1,
        });
        idx += 1;
      }
    }

    this.difficulty = difficulty;
    this.seed = seed | 0;
    this.tableau = tableau;
    this.stock = deck.slice(idx);
    this.completedRuns = [];
    this.undoStack = [];
    this.score = 500;
    this.moves = 0;
    this.won = false;
    this.outcomeRecorded = false;
    this.lastWinNewHighScore = false;
    this.hintCursor = 0;
  }

  private recordLossIfActive(): void {
    if (this.won || this.outcomeRecorded || this.moves <= 0) {
      return;
    }
    const cur = this.stats[this.difficulty];
    const nextStreak = cur.currentStreak < 0 ? cur.currentStreak - 1 : -1;
    this.stats[this.difficulty] = {
      ...cur,
      losses: cur.losses + 1,
      currentStreak: nextStreak,
      maxLossStreak: Math.max(cur.maxLossStreak, -nextStreak),
    };
    this.outcomeRecorded = true;
  }

  private recordWin(): void {
    if (this.outcomeRecorded) {
      return;
    }
    const cur = this.stats[this.difficulty];
    const isNewHigh = this.score > cur.highScore;
    const nextStreak = cur.currentStreak > 0 ? cur.currentStreak + 1 : 1;
    this.stats[this.difficulty] = {
      ...cur,
      wins: cur.wins + 1,
      highScore: Math.max(cur.highScore, this.score),
      currentStreak: nextStreak,
      maxWinStreak: Math.max(cur.maxWinStreak, nextStreak),
    };
    this.lastWinNewHighScore = isNewHigh;
    this.outcomeRecorded = true;
  }

  private resolveCompletedRun(col: number): boolean {
    const column = this.tableau[col];
    if (!column) {
      return false;
    }
    const start = findCompletedRunStart(column);
    if (start === -1) {
      return false;
    }
    const removed = column.splice(start, 13);
    const suit = removed[0]!.card.suit;
    this.completedRuns.push({
      suit,
      cards: removed.map((item) => item.card),
    });
    this.score += 100;

    if (column.length > 0) {
      const top = column[column.length - 1]!;
      if (!top.faceUp) {
        column[column.length - 1] = { card: top.card, faceUp: true };
      }
    }

    // Completing a K..A run clears the undo stack (cannot be undone).
    this.undoStack = [];
    return true;
  }

  newGame(
    seed: number = Date.now() | 0,
    difficulty: SpiderDifficulty = this.difficulty,
  ): void {
    this.recordLossIfActive();
    this.dealInternal(sanitizeSpiderDifficulty(difficulty), seed | 0);
  }

  restartGame(): void {
    this.recordLossIfActive();
    this.dealInternal(this.difficulty, this.seed);
  }

  setDifficulty(
    difficulty: SpiderDifficulty,
    seed: number = Date.now() | 0,
  ): void {
    this.newGame(seed, difficulty);
  }

  applyOptions(nextOptions: SpiderOptions): void {
    this.options = sanitizeSpiderOptions(nextOptions);
  }

  resetStats(difficulty?: SpiderDifficulty): void {
    if (difficulty === undefined) {
      this.stats = {
        1: emptyDifficultyStats(),
        2: emptyDifficultyStats(),
        4: emptyDifficultyStats(),
      };
      return;
    }
    const d = sanitizeSpiderDifficulty(difficulty);
    this.stats[d] = emptyDifficultyStats();
  }

  recordAbandonLossIfActive(): void {
    this.recordLossIfActive();
  }

  canMoveCards(fromCol: number, cardIndex: number, toCol: number): boolean {
    if (this.won) {
      return false;
    }
    if (
      fromCol < 0 ||
      fromCol >= 10 ||
      toCol < 0 ||
      toCol >= 10 ||
      fromCol === toCol
    ) {
      return false;
    }
    const source = this.tableau[fromCol]!;
    const target = this.tableau[toCol]!;
    if (!isMovableRun(source, cardIndex)) {
      return false;
    }
    return canDropRun(source.slice(cardIndex), target);
  }

  moveCards(
    fromCol: number,
    cardIndex: number,
    toCol: number,
  ): SpiderMoveResult {
    if (!this.canMoveCards(fromCol, cardIndex, toCol)) {
      return { moved: false, completedCols: [], won: this.won };
    }

    const source = this.tableau[fromCol]!;
    const target = this.tableau[toCol]!;
    const movedItems = source.splice(cardIndex);
    target.push(...movedItems);

    let flippedFromCard = false;
    if (source.length > 0) {
      const top = source[source.length - 1]!;
      if (!top.faceUp) {
        source[source.length - 1] = { card: top.card, faceUp: true };
        flippedFromCard = true;
      }
    }

    this.score = Math.max(0, this.score - 1);
    this.moves += 1;
    this.undoStack.push({
      fromCol,
      toCol,
      movedCount: movedItems.length,
      flippedFromCard,
    });
    this.hintCursor = 0;

    const completedCols: number[] = [];
    if (this.resolveCompletedRun(toCol)) {
      completedCols.push(toCol);
    }

    if (this.completedRuns.length === 8) {
      this.won = true;
      this.recordWin();
    }

    return {
      moved: true,
      completedCols,
      won: this.won,
    };
  }

  autoMove(fromCol: number, cardIndex: number): SpiderMoveResult {
    if (this.won) {
      return { moved: false, completedCols: [], won: true };
    }
    const targetCol = findBestAutoMoveTarget(this.tableau, fromCol, cardIndex);
    if (targetCol === null) {
      return { moved: false, completedCols: [], won: false };
    }
    return this.moveCards(fromCol, cardIndex, targetCol);
  }

  dealStockRow(): SpiderDealResult {
    if (this.won) {
      return {
        status: 'already_won',
        dealtCards: [],
        completedCols: [],
        won: true,
      };
    }

    const eligibility = canDealStockRow(this.tableau, this.stock);
    if (eligibility !== 'ok') {
      return {
        status: eligibility,
        dealtCards: [],
        completedCols: [],
        won: false,
      };
    }

    const dealtCards: SpiderCard[] = [];
    for (let col = 0; col < 10; col++) {
      const card = this.stock.pop()!;
      dealtCards.push(card);
      this.tableau[col]!.push({ card, faceUp: true });
    }

    // Dealing a new row clears the undo stack (cannot be undone).
    this.undoStack = [];
    this.hintCursor = 0;

    const completedCols: number[] = [];
    for (let col = 0; col < 10; col++) {
      if (this.resolveCompletedRun(col)) {
        completedCols.push(col);
      }
    }

    if (this.completedRuns.length === 8) {
      this.won = true;
      this.recordWin();
    }

    return {
      status: 'dealt',
      dealtCards,
      completedCols,
      won: this.won,
    };
  }

  undo(): boolean {
    if (this.won || this.undoStack.length === 0) {
      return false;
    }
    const entry = this.undoStack.pop()!;
    const source = this.tableau[entry.fromCol]!;
    const target = this.tableau[entry.toCol]!;

    if (target.length < entry.movedCount) {
      return false;
    }

    if (entry.flippedFromCard && source.length > 0) {
      const top = source[source.length - 1]!;
      source[source.length - 1] = { card: top.card, faceUp: false };
    }

    const restored = target.splice(
      target.length - entry.movedCount,
      entry.movedCount,
    );
    source.push(...restored);

    this.score = Math.max(0, this.score - 1);
    this.moves += 1;
    this.hintCursor = 0;
    return true;
  }

  getAvailableHints(): SpiderHint[] {
    if (this.won) {
      return [];
    }
    return findAvailableHints(this.tableau, this.stock);
  }

  cycleHint(): SpiderHint | null {
    const hints = this.getAvailableHints();
    if (hints.length === 0) {
      this.hintCursor = 0;
      return null;
    }
    const hint = hints[this.hintCursor % hints.length]!;
    this.hintCursor = (this.hintCursor + 1) % hints.length;
    return hint;
  }

  serializeGame(): SpiderSerializedGame {
    return {
      version: 1,
      difficulty: this.difficulty,
      seed: this.seed,
      tableau: this.tableau.map((col) =>
        col.map((item) => ({ card: { ...item.card }, faceUp: item.faceUp })),
      ),
      stock: this.stock.map((card) => ({ ...card })),
      completedRuns: this.completedRuns.map((run) => ({
        suit: run.suit,
        cards: run.cards.map((card) => ({ ...card })),
      })),
      score: this.score,
      moves: this.moves,
      won: this.won,
    };
  }

  loadSerializedGame(raw: unknown): boolean {
    const saved = sanitizeSpiderSavedGame(raw);
    if (!saved) {
      return false;
    }
    this.difficulty = saved.difficulty;
    this.seed = saved.seed;
    this.tableau = saved.tableau.map((col) =>
      col.map((item) => ({ card: { ...item.card }, faceUp: item.faceUp })),
    );
    this.stock = saved.stock.map((card) => ({ ...card }));
    this.completedRuns = saved.completedRuns.map((run) => ({
      suit: run.suit,
      cards: run.cards.map((card) => ({ ...card })),
    }));
    this.score = saved.score;
    this.moves = saved.moves;
    this.won = saved.won;
    this.undoStack = [];
    this.outcomeRecorded = saved.won;
    this.lastWinNewHighScore = false;
    this.hintCursor = 0;
    return true;
  }

  getDifficulty(): SpiderDifficulty {
    return this.difficulty;
  }

  getSeed(): number {
    return this.seed;
  }

  getStats(): SpiderStats {
    return cloneStats(this.stats);
  }

  getState(): SpiderGameState {
    return {
      difficulty: this.difficulty,
      seed: this.seed,
      tableau: this.tableau.map((col) =>
        col.map((item) => ({ card: { ...item.card }, faceUp: item.faceUp })),
      ),
      stock: this.stock.map((card) => ({ ...card })),
      completedRuns: this.completedRuns.map((run) => ({
        suit: run.suit,
        cards: run.cards.map((card) => ({ ...card })),
      })),
      score: this.score,
      moves: this.moves,
      won: this.won,
      canUndo: !this.won && this.undoStack.length > 0,
      outcomeRecorded: this.outcomeRecorded,
      options: { ...this.options },
    };
  }

  getHudSnapshot(): SpiderHudSnapshot {
    return {
      difficulty: this.difficulty,
      score: this.score,
      moves: this.moves,
      dealsRemaining: Math.floor(this.stock.length / 10),
      completedCount: this.completedRuns.length,
      canUndo: !this.won && this.undoStack.length > 0,
      won: this.won,
      isNewHighScore: this.lastWinNewHighScore,
      options: { ...this.options },
      stats: this.getStats(),
    };
  }
}
