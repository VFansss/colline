import {
  TWO_OF_CLUBS_ID,
  cardPenaltyPoints,
  heartsRankValue,
  isPenaltyCard,
  type Card,
  type HeartsMoveError,
  type PassDirection,
  type PlayedCard,
  type Seat,
} from './types';

export function getPassDirection(handNumber: number): PassDirection {
  const normalized = Math.max(1, Math.floor(handNumber));
  const cycle = (normalized - 1) % 4;
  if (cycle === 0) return 'left';
  if (cycle === 1) return 'right';
  if (cycle === 2) return 'across';
  return 'hold';
}

export function getPassTarget(seat: Seat, direction: PassDirection): Seat {
  switch (direction) {
    case 'left':
      return ((seat + 1) & 3) as Seat;
    case 'right':
      return ((seat + 3) & 3) as Seat;
    case 'across':
      return ((seat + 2) & 3) as Seat;
    case 'hold':
      return seat;
  }
}

export function getLegalCards(
  hand: readonly Card[],
  trick: readonly PlayedCard[],
  trickIndex: number,
  heartsBroken: boolean,
): Card[] {
  if (hand.length === 0) {
    return [];
  }

  // Leading a trick
  if (trick.length === 0) {
    if (trickIndex === 0) {
      const twoClubs = hand.find((c) => c.id === TWO_OF_CLUBS_ID);
      if (twoClubs) {
        return [twoClubs];
      }
    }
    if (heartsBroken) {
      return [...hand];
    }
    const nonHearts = hand.filter((c) => c.suit !== 2);
    return nonHearts.length > 0 ? nonHearts : [...hand];
  }

  // Following an existing lead
  const leadCard = trick[0];
  if (!leadCard) {
    return [...hand];
  }
  const leadSuit = leadCard.card.suit;
  const matchingSuit = hand.filter((c) => c.suit === leadSuit);
  if (matchingSuit.length > 0) {
    return matchingSuit;
  }

  // Void in lead suit: on Trick 1, cannot dump penalty cards unless holding only penalty cards
  if (trickIndex === 0) {
    const nonPenalty = hand.filter((c) => !isPenaltyCard(c));
    if (nonPenalty.length > 0) {
      return nonPenalty;
    }
  }

  return [...hand];
}

export type PlayValidationResult =
  | { readonly ok: true; readonly card: Card }
  | { readonly ok: false; readonly error: HeartsMoveError };

export function validatePlay(
  hand: readonly Card[],
  cardId: number,
  trick: readonly PlayedCard[],
  trickIndex: number,
  heartsBroken: boolean,
): PlayValidationResult {
  const card = hand.find((c) => c.id === cardId);
  if (!card) {
    return { ok: false, error: 'card_not_in_hand' };
  }

  const legal = getLegalCards(hand, trick, trickIndex, heartsBroken);
  if (legal.some((c) => c.id === cardId)) {
    return { ok: true, card };
  }

  if (trick.length === 0) {
    if (trickIndex === 0 && hand.some((c) => c.id === TWO_OF_CLUBS_ID)) {
      return { ok: false, error: 'must_lead_two_clubs' };
    }
    return { ok: false, error: 'hearts_not_broken' };
  }

  const leadCard = trick[0];
  if (leadCard) {
    const leadSuit = leadCard.card.suit;
    if (hand.some((c) => c.suit === leadSuit) && card.suit !== leadSuit) {
      return { ok: false, error: 'must_follow_suit' };
    }
  }

  return { ok: false, error: 'no_points_first_trick' };
}

export function resolveTrickWinner(trick: readonly PlayedCard[]): {
  readonly winner: Seat;
  readonly points: number;
} {
  const first = trick[0];
  if (!first) {
    return { winner: 0, points: 0 };
  }
  const leadSuit = first.card.suit;
  let winner: Seat = first.seat;
  let bestVal = heartsRankValue(first.card.rank);
  let points = cardPenaltyPoints(first.card);

  for (let i = 1; i < trick.length; i++) {
    const entry = trick[i];
    if (!entry) continue;
    points += cardPenaltyPoints(entry.card);
    if (entry.card.suit === leadSuit) {
      const val = heartsRankValue(entry.card.rank);
      if (val > bestVal) {
        bestVal = val;
        winner = entry.seat;
      }
    }
  }

  return { winner, points };
}

export function computeHandFinalScores(
  rawPoints: readonly [number, number, number, number],
): {
  readonly scores: readonly [number, number, number, number];
  readonly moonShooter: Seat | null;
} {
  for (let s = 0; s < 4; s++) {
    if (rawPoints[s] === 26) {
      const shooter = s as Seat;
      const adjusted: [number, number, number, number] = [
        shooter === 0 ? 0 : 26,
        shooter === 1 ? 0 : 26,
        shooter === 2 ? 0 : 26,
        shooter === 3 ? 0 : 26,
      ];
      return { scores: adjusted, moonShooter: shooter };
    }
  }
  return {
    scores: [rawPoints[0], rawPoints[1], rawPoints[2], rawPoints[3]],
    moonShooter: null,
  };
}

export function determineGameWinners(
  totalScores: readonly [number, number, number, number],
): Seat[] {
  const minScore = Math.min(
    totalScores[0],
    totalScores[1],
    totalScores[2],
    totalScores[3],
  );
  const winners: Seat[] = [];
  for (let s = 0; s < 4; s++) {
    if (totalScores[s] === minScore) {
      winners.push(s as Seat);
    }
  }
  return winners;
}
