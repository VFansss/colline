export type Suit = 0 | 1 | 2 | 3; // 0: Fiori, 1: Quadri, 2: Cuori, 3: Picche
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  /** Resource ID in 1..52 matching suit * 13 + rank. */
  readonly id: number;
  readonly suit: Suit;
  readonly rank: Rank;
}

export interface TableauCard {
  readonly card: Card;
  faceUp: boolean;
}

export type DrawMode = 1 | 3;
export type ScoringMode = 'standard' | 'vegas' | 'none';

export const SOLITAIRE_BACK_IDS = [
  54, 55, 60, 61, 58, 59,
  56, 57, 62, 63, 64, 65,
] as const;

export type SolitaireBackId = (typeof SOLITAIRE_BACK_IDS)[number];

export const DEFAULT_SOLITAIRE_BACK_ID: SolitaireBackId = 60;

export interface SolitaireOptions {
  drawMode: DrawMode;
  scoringMode: ScoringMode;
  timed: boolean;
  statusBar: boolean;
  outlineDragging: boolean;
  cumulativeScore: boolean;
}

export type PileLocation =
  | { readonly zone: 'stock' }
  | { readonly zone: 'waste' }
  | { readonly zone: 'foundation'; readonly index: 0 | 1 | 2 | 3 }
  | { readonly zone: 'tableau'; readonly index: 0 | 1 | 2 | 3 | 4 | 5 | 6 };

export interface GameState {
  readonly seed: number;
  readonly options: Readonly<SolitaireOptions>;
  readonly stock: readonly Card[];
  readonly waste: readonly Card[];
  readonly wasteVisibleCount: number;
  readonly stockPasses: number;
  readonly foundations: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];
  readonly tableau: readonly [
    readonly TableauCard[],
    readonly TableauCard[],
    readonly TableauCard[],
    readonly TableauCard[],
    readonly TableauCard[],
    readonly TableauCard[],
    readonly TableauCard[],
  ];
  readonly score: number;
  readonly timeSeconds: number;
  readonly started: boolean;
  readonly won: boolean;
  readonly canUndo: boolean;
  readonly moves: number;
}

export interface HudSnapshot {
  readonly score: number;
  readonly timeSeconds: number;
  readonly scoringMode: ScoringMode;
  readonly timed: boolean;
  readonly statusBar: boolean;
  readonly outlineDragging: boolean;
  readonly drawMode: DrawMode;
  readonly cumulativeScore: boolean;
  readonly started: boolean;
  readonly won: boolean;
  readonly canUndo: boolean;
}
