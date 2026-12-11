export type Suit = 0 | 1 | 2 | 3; // 0: Clubs, 1: Diamonds, 2: Hearts, 3: Spades

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export type SpiderDifficulty = 1 | 2 | 4;

export type SpiderBackId =
  | 54
  | 55
  | 56
  | 57
  | 58
  | 59
  | 60
  | 61
  | 62
  | 63
  | 64
  | 65;

export interface SpiderCard {
  /** Unique card instance index in 0..103 across the two 52-card decks. */
  readonly uid: number;
  /** Shared CardAtlas face ID: suit * 13 + rank (1..52). */
  readonly cardId: number;
  readonly suit: Suit;
  readonly rank: Rank;
}

export interface SpiderTableauCard {
  readonly card: SpiderCard;
  readonly faceUp: boolean;
}

export interface SpiderCompletedRun {
  readonly suit: Suit;
  readonly cards: readonly SpiderCard[];
}

export interface SpiderOptions {
  readonly sound: boolean;
  readonly showScore: boolean;
  readonly outlineDragging: boolean;
  readonly animateDeal: boolean;
  readonly autoSave: boolean;
}

export interface SpiderDifficultyStats {
  readonly wins: number;
  readonly losses: number;
  readonly highScore: number;
  readonly maxWinStreak: number;
  readonly maxLossStreak: number;
  /** Positive for current consecutive wins, negative for consecutive losses. */
  readonly currentStreak: number;
}

export type SpiderStats = Readonly<
  Record<SpiderDifficulty, SpiderDifficultyStats>
>;

export interface SpiderSettings {
  readonly version: 1;
  readonly difficulty: SpiderDifficulty;
  readonly options: SpiderOptions;
  readonly backId: SpiderBackId;
  readonly stats: SpiderStats;
}

export type SpiderHint =
  | {
      readonly kind: 'move';
      readonly fromCol: number;
      readonly cardIndex: number;
      readonly toCol: number;
      readonly priority: number;
    }
  | {
      readonly kind: 'deal';
    };

export interface SpiderUndoEntry {
  readonly fromCol: number;
  readonly toCol: number;
  readonly movedCount: number;
  readonly flippedFromCard: boolean;
}

export interface SpiderGameState {
  readonly difficulty: SpiderDifficulty;
  readonly seed: number;
  readonly tableau: readonly (readonly SpiderTableauCard[])[];
  readonly stock: readonly SpiderCard[];
  readonly completedRuns: readonly SpiderCompletedRun[];
  readonly score: number;
  readonly moves: number;
  readonly won: boolean;
  readonly canUndo: boolean;
  readonly outcomeRecorded: boolean;
  readonly options: SpiderOptions;
}

export interface SpiderHudSnapshot {
  readonly difficulty: SpiderDifficulty;
  readonly score: number;
  readonly moves: number;
  readonly dealsRemaining: number;
  readonly completedCount: number;
  readonly canUndo: boolean;
  readonly won: boolean;
  readonly isNewHighScore: boolean;
  readonly options: SpiderOptions;
  readonly stats: SpiderStats;
}

export interface SpiderMoveResult {
  readonly moved: boolean;
  readonly completedCols: readonly number[];
  readonly won: boolean;
}

export interface SpiderDealResult {
  readonly status: 'dealt' | 'empty_column' | 'empty_stock' | 'already_won';
  readonly dealtCards: readonly SpiderCard[];
  readonly completedCols: readonly number[];
  readonly won: boolean;
}

export interface SpiderSerializedGame {
  readonly version: 1;
  readonly difficulty: SpiderDifficulty;
  readonly seed: number;
  readonly tableau: readonly (readonly SpiderTableauCard[])[];
  readonly stock: readonly SpiderCard[];
  readonly completedRuns: readonly SpiderCompletedRun[];
  readonly score: number;
  readonly moves: number;
  readonly won: boolean;
}
