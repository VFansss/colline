export type Suit = 0 | 1 | 2 | 3; // 0: Clubs, 1: Diamonds, 2: Hearts, 3: Spades
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type Seat = 0 | 1 | 2 | 3; // 0: South, 1: West, 2: North, 3: East

export interface Card {
  /** Resource ID in 1..52 matching suit * 13 + rank. */
  readonly id: number;
  readonly suit: Suit;
  readonly rank: Rank;
}

export const TWO_OF_CLUBS_ID = 2; // 0 * 13 + 2
export const QUEEN_OF_SPADES_ID = 51; // 3 * 13 + 12

export type PassDirection = 'left' | 'right' | 'across' | 'hold';

export type HeartsPhase =
  | 'passing'
  | 'pass_review'
  | 'playing'
  | 'trick_complete'
  | 'hand_over'
  | 'game_over';

export type HeartsMoveError =
  | 'not_your_turn'
  | 'card_not_in_hand'
  | 'must_lead_two_clubs'
  | 'must_follow_suit'
  | 'hearts_not_broken'
  | 'no_points_first_trick';

export interface PlayedCard {
  readonly seat: Seat;
  readonly card: Card;
}

export interface HandScoreRecord {
  readonly handNumber: number;
  readonly points: readonly [number, number, number, number];
  readonly moonShooter: Seat | null;
}

export interface HeartsState {
  readonly gameSeed: number;
  readonly handSeed: number;
  readonly targetScore: number;
  readonly handNumber: number;
  readonly passDirection: PassDirection;
  readonly phase: HeartsPhase;
  readonly hands: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];
  readonly selectedPassIds: readonly number[];
  readonly aiPassIds: readonly [
    readonly number[],
    readonly number[],
    readonly number[],
    readonly number[],
  ];
  readonly receivedCardIds: readonly number[];
  readonly turnSeat: Seat;
  readonly trickIndex: number;
  readonly currentTrick: readonly PlayedCard[];
  readonly trickWinner: Seat | null;
  readonly trickPoints: number;
  readonly heartsBroken: boolean;
  readonly handPoints: readonly [number, number, number, number];
  readonly totalScores: readonly [number, number, number, number];
  readonly scoreHistory: readonly HandScoreRecord[];
  readonly lastMoonShooter: Seat | null;
  readonly winners: readonly Seat[];
  readonly lastError: HeartsMoveError | null;
}

export interface HeartsHudSnapshot {
  readonly phase: HeartsPhase;
  readonly handNumber: number;
  readonly passDirection: PassDirection;
  readonly selectedPassCount: number;
  readonly turnSeat: Seat;
  readonly trickIndex: number;
  readonly trickLeader: Seat | null;
  readonly trickWinner: Seat | null;
  readonly heartsBroken: boolean;
  readonly handPoints: readonly [number, number, number, number];
  readonly totalScores: readonly [number, number, number, number];
  readonly scoreHistory: readonly HandScoreRecord[];
  readonly lastMoonShooter: Seat | null;
  readonly winners: readonly Seat[];
  readonly lastError: HeartsMoveError | null;
  readonly hasTwoOfClubs: boolean;
  readonly targetScore: number;
}

export type PlayCardResult =
  | {
      readonly ok: true;
      readonly card: Card;
      readonly trickCompleted: boolean;
      readonly trickWinner: Seat | null;
      readonly trickPoints: number;
      readonly justBrokeHearts: boolean;
      readonly playedQueenOfSpades: boolean;
    }
  | {
      readonly ok: false;
      readonly error: HeartsMoveError;
    };

export interface CollectTrickResult {
  readonly handEnded: boolean;
  readonly gameOver: boolean;
  readonly handScores: readonly [number, number, number, number] | null;
  readonly moonShooter: Seat | null;
  readonly totalScores: readonly [number, number, number, number];
  readonly winners: readonly Seat[];
}

export function nextSeat(seat: Seat): Seat {
  return ((seat + 1) & 3) as Seat;
}

export function heartsRankValue(rank: Rank): number {
  return rank === 1 ? 14 : rank;
}

export function cardPenaltyPoints(card: Card): number {
  if (card.suit === 2) {
    return 1;
  }
  if (card.id === QUEEN_OF_SPADES_ID) {
    return 13;
  }
  return 0;
}

export function isPenaltyCard(card: Card): boolean {
  return card.suit === 2 || card.id === QUEEN_OF_SPADES_ID;
}
