export type Suit = 0 | 1 | 2 | 3; // 0: Fiori/Clubs, 1: Quadri/Diamonds, 2: Cuori/Hearts, 3: Picche/Spades
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  /** Resource ID in 1..52 matching suit * 13 + rank. */
  readonly id: number;
  readonly suit: Suit;
  readonly rank: Rank;
}

export type FreeCellIndex = 0 | 1 | 2 | 3;
export type HomeCellIndex = 0 | 1 | 2 | 3;
export type CascadeIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type PileLocation =
  | { readonly zone: 'freecell'; readonly index: FreeCellIndex }
  | { readonly zone: 'homecell'; readonly index: HomeCellIndex }
  | { readonly zone: 'cascade'; readonly index: CascadeIndex };

export interface FreecellOptions {
  displayMessages: boolean;
  quickPlay: boolean;
  doubleClickEmptyFreeCell: boolean;
}

export interface FreecellStats {
  totalWon: number;
  totalLost: number;
  bestWinStreak: number;
  bestLossStreak: number;
  /** Positive for active win streak, negative for active loss streak, 0 if none. */
  currentStreak: number;
}

export interface SessionStats {
  sessionWon: number;
  sessionLost: number;
}

export interface FreecellSettings {
  version: 1;
  options: FreecellOptions;
  stats: FreecellStats;
}

export type MoveRejectionReason =
  | 'illegal_move'
  | 'supermove_limit'
  | 'home_locked'
  | 'freecell_occupied'
  | 'no_empty_freecell'
  | 'empty_source';

export interface AutoMoveStep {
  readonly card: Card;
  readonly from: PileLocation;
  readonly to: { readonly zone: 'homecell'; readonly index: HomeCellIndex };
}

export type MoveResult =
  | {
      readonly ok: true;
      readonly cards: readonly Card[];
      readonly from: PileLocation;
      readonly to: PileLocation;
      readonly autoMoves: readonly AutoMoveStep[];
    }
  | {
      readonly ok: false;
      readonly reason: MoveRejectionReason;
      readonly required?: number;
      readonly maxAllowed?: number;
    };

export type ClickMoveResolution =
  | MoveResult
  | {
      readonly ok: false;
      readonly reason: 'ambiguous_empty_column';
      readonly fromCol: CascadeIndex;
      readonly toCol: CascadeIndex;
      readonly maxStackCount: number;
    };

export interface GameState {
  readonly gameNumber: number;
  readonly freeCells: readonly [
    Card | null,
    Card | null,
    Card | null,
    Card | null,
  ];
  readonly homeCells: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];
  readonly cascades: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];
  readonly options: Readonly<FreecellOptions>;
  readonly cardsLeft: number;
  readonly moves: number;
  readonly started: boolean;
  readonly won: boolean;
  readonly noMoves: boolean;
  readonly canUndo: boolean;
}

export interface HudSnapshot {
  readonly gameNumber: number;
  readonly cardsLeft: number;
  readonly moves: number;
  readonly started: boolean;
  readonly won: boolean;
  readonly noMoves: boolean;
  readonly canUndo: boolean;
  readonly options: Readonly<FreecellOptions>;
}
