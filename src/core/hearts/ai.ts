import { getLegalCards } from './rules';
import {
  QUEEN_OF_SPADES_ID,
  TWO_OF_CLUBS_ID,
  cardPenaltyPoints,
  heartsRankValue,
  type Card,
  type PassDirection,
  type PlayedCard,
  type Seat,
  type Suit,
} from './types';

export interface AiTurnContext {
  readonly seat: Seat;
  readonly hand: readonly Card[];
  readonly trick: readonly PlayedCard[];
  readonly trickIndex: number;
  readonly heartsBroken: boolean;
  readonly handPoints: readonly [number, number, number, number];
  readonly playedCardIds: ReadonlySet<number>;
}

function countBySuit(hand: readonly Card[]): [number, number, number, number] {
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  for (const card of hand) {
    counts[card.suit] = counts[card.suit] + 1;
  }
  return counts;
}

function isStrongMoonHand(hand: readonly Card[]): boolean {
  const counts = countBySuit(hand);
  const hearts = hand.filter((c) => c.suit === 2);
  const spades = hand.filter((c) => c.suit === 3);

  let highHonors = 0;
  let acesAndKings = 0;
  for (const card of hand) {
    const val = heartsRankValue(card.rank);
    if (val >= 12) highHonors++;
    if (val >= 13) acesAndKings++;
  }

  const hasSpadeTop =
    spades.some((c) => c.rank === 1) &&
    spades.some((c) => c.rank === 13 || c.id === QUEEN_OF_SPADES_ID);
  const hasHeartTop =
    hearts.length >= 5 &&
    hearts.some((c) => c.rank === 1) &&
    hearts.some((c) => c.rank === 13);

  const longestSuit = Math.max(counts[0], counts[1], counts[2], counts[3]);
  return (
    highHonors >= 7 &&
    acesAndKings >= 5 &&
    hasSpadeTop &&
    (hasHeartTop || longestSuit >= 6)
  );
}

/**
 * Deterministically picks 3 cards to pass (zero randomness).
 */
export function choosePassCards(
  hand: readonly Card[],
  direction: PassDirection,
): number[] {
  if (direction === 'hold' || hand.length <= 3) {
    return [];
  }

  const suitCounts = countBySuit(hand);
  const tryMoon = isStrongMoonHand(hand);

  const scored = hand.map((card) => {
    const rv = heartsRankValue(card.rank);
    let score = 0;

    if (tryMoon) {
      // Keep high control cards and top Hearts/Spades; shed low isolated weak cards
      if (card.id === QUEEN_OF_SPADES_ID || rv >= 13) {
        score -= 500;
      } else if (card.suit === 2 && rv >= 10) {
        score -= 300 + rv * 10;
      } else {
        const len = suitCounts[card.suit];
        const voidBonus = len <= 2 ? (3 - len) * 60 : 0;
        score += 100 - rv * 6 + voidBonus;
      }
      return { card, score, rv };
    }

    const spadeCount = suitCounts[3];
    const clubCount = suitCounts[0];
    const diamondCount = suitCounts[1];

    if (card.id === QUEEN_OF_SPADES_ID) {
      // Pass Q♠ unless well-protected with >= 4 Spades and low guards
      const lowSpadeGuards = hand.filter(
        (c) => c.suit === 3 && heartsRankValue(c.rank) < 12,
      ).length;
      score += spadeCount <= 3 || lowSpadeGuards < 3 ? 950 : 120;
    } else if (card.suit === 3 && (card.rank === 1 || card.rank === 13)) {
      const lowSpadeGuards = hand.filter(
        (c) => c.suit === 3 && heartsRankValue(c.rank) < 12,
      ).length;
      score +=
        spadeCount <= 3 || lowSpadeGuards < 2
          ? 780 + rv * 5
          : 150 + rv * 3;
    } else if (card.suit === 2) {
      // Shed high Hearts aggressively
      score += rv >= 11 ? 520 + rv * 14 : rv >= 7 ? 240 + rv * 10 : 60 + rv * 6;
    } else if (card.suit === 0 || card.suit === 1) {
      const len = card.suit === 0 ? clubCount : diamondCount;
      // Reward voiding short Club/Diamond suits and shedding high honors
      const shortSuitBonus = len <= 3 ? (4 - len) * 140 : 0;
      score += shortSuitBonus + rv * 18;
      if (card.id === TWO_OF_CLUBS_ID && len > 1) {
        score -= 90;
      }
    } else {
      // Low Spades (< Q♠) are valuable guards unless very high (J♠)
      score += rv === 11 ? 140 : rv * 4;
    }

    return { card, score, rv };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.rv !== a.rv) return b.rv - a.rv;
    return b.card.id - a.card.id;
  });

  return scored.slice(0, 3).map((entry) => entry.card.id);
}

function detectMoonStatus(
  seat: Seat,
  handPoints: readonly [number, number, number, number],
  hand: readonly Card[],
): { pursuingMoon: boolean; stopperSeat: Seat | null } {
  const totalTaken =
    handPoints[0] + handPoints[1] + handPoints[2] + handPoints[3];
  if (totalTaken === 0) {
    return { pursuingMoon: false, stopperSeat: null };
  }

  // Moon is still mathematically live only if exactly one seat holds all taken points
  let soloSeat: Seat | null = null;
  for (let s = 0; s < 4; s++) {
    if (handPoints[s] === totalTaken) {
      soloSeat = s as Seat;
      break;
    }
  }

  if (soloSeat === null) {
    return { pursuingMoon: false, stopperSeat: null };
  }

  if (soloSeat === seat) {
    const highCards = hand.filter((c) => heartsRankValue(c.rank) >= 12).length;
    const pursuing = totalTaken >= 16 && highCards >= Math.ceil(hand.length / 2);
    return { pursuingMoon: pursuing, stopperSeat: null };
  }

  if (totalTaken >= 14) {
    return { pursuingMoon: false, stopperSeat: soloSeat };
  }

  return { pursuingMoon: false, stopperSeat: null };
}

function highestInTrickOfSuit(
  trick: readonly PlayedCard[],
  suit: Suit,
): number {
  let best = 0;
  for (const entry of trick) {
    if (entry.card.suit === suit) {
      const rv = heartsRankValue(entry.card.rank);
      if (rv > best) best = rv;
    }
  }
  return best;
}

function trickCurrentPoints(trick: readonly PlayedCard[]): number {
  let pts = 0;
  for (const entry of trick) {
    pts += cardPenaltyPoints(entry.card);
  }
  return pts;
}

function currentTrickWinnerSeat(trick: readonly PlayedCard[]): Seat | null {
  const first = trick[0];
  if (!first) return null;
  const leadSuit = first.card.suit;
  let winner = first.seat;
  let best = heartsRankValue(first.card.rank);
  for (let i = 1; i < trick.length; i++) {
    const entry = trick[i];
    if (entry && entry.card.suit === leadSuit) {
      const rv = heartsRankValue(entry.card.rank);
      if (rv > best) {
        best = rv;
        winner = entry.seat;
      }
    }
  }
  return winner;
}

/**
 * Deterministic strategic AI move selector. Always returns a legal card ID.
 */
export function chooseAiCard(ctx: AiTurnContext): number {
  const legal = getLegalCards(
    ctx.hand,
    ctx.trick,
    ctx.trickIndex,
    ctx.heartsBroken,
  );
  if (legal.length === 0) {
    throw new Error('AI has no legal cards to play');
  }
  if (legal.length === 1) {
    return legal[0]!.id;
  }

  const suitCounts = countBySuit(ctx.hand);
  const queenPlayed =
    ctx.playedCardIds.has(QUEEN_OF_SPADES_ID) ||
    ctx.trick.some((p) => p.card.id === QUEEN_OF_SPADES_ID);
  const { pursuingMoon, stopperSeat } = detectMoonStatus(
    ctx.seat,
    ctx.handPoints,
    ctx.hand,
  );

  // Leading a trick
  if (ctx.trick.length === 0) {
    if (pursuingMoon) {
      const sorted = [...legal].sort((a, b) => {
        const rd = heartsRankValue(b.rank) - heartsRankValue(a.rank);
        if (rd !== 0) return rd;
        return suitCounts[b.suit] - suitCounts[a.suit];
      });
      return sorted[0]!.id;
    }

    if (stopperSeat !== null) {
      // Force points to break a live Moon threat
      const hearts = legal
        .filter((c) => c.suit === 2)
        .sort((a, b) => heartsRankValue(a.rank) - heartsRankValue(b.rank));
      if (hearts[0]) {
        return hearts[0].id;
      }
      const highLead = [...legal]
        .filter((c) => c.id !== QUEEN_OF_SPADES_ID)
        .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
      if (highLead[0]) {
        return highLead[0].id;
      }
    }

    // Probe Spades below Q♠ if Q♠ is unseen and we do not hold Q/K/A♠
    const holdsDangerousSpade = ctx.hand.some(
      (c) =>
        c.id === QUEEN_OF_SPADES_ID ||
        (c.suit === 3 && (c.rank === 1 || c.rank === 13)),
    );
    if (!queenPlayed && !holdsDangerousSpade) {
      const safeSpades = legal
        .filter((c) => c.suit === 3 && heartsRankValue(c.rank) < 12)
        .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
      if (safeSpades[0]) {
        return safeSpades[0].id;
      }
    }

    // Prefer lowest card from shortest non-Heart suit (or lowest safe card overall)
    const sorted = [...legal].sort((a, b) => {
      const aIsQueenSpade = a.id === QUEEN_OF_SPADES_ID ? 1 : 0;
      const bIsQueenSpade = b.id === QUEEN_OF_SPADES_ID ? 1 : 0;
      if (aIsQueenSpade !== bIsQueenSpade) {
        return aIsQueenSpade - bIsQueenSpade;
      }
      const aIsHeart = a.suit === 2 ? 1 : 0;
      const bIsHeart = b.suit === 2 ? 1 : 0;
      if (aIsHeart !== bIsHeart) {
        return aIsHeart - bIsHeart;
      }
      const rvDiff = heartsRankValue(a.rank) - heartsRankValue(b.rank);
      if (rvDiff !== 0) {
        return rvDiff;
      }
      return suitCounts[a.suit] - suitCounts[b.suit];
    });
    return sorted[0]!.id;
  }

  // Following or void
  const leadCard = ctx.trick[0]!;
  const leadSuit = leadCard.card.suit;
  const followingSuit = legal[0]!.suit === leadSuit;
  const currHigh = highestInTrickOfSuit(ctx.trick, leadSuit);
  const trickPts = trickCurrentPoints(ctx.trick);
  const currentWinner = currentTrickWinnerSeat(ctx.trick);
  const isFourthSeat = ctx.trick.length === 3;

  if (followingSuit) {
    const under = legal
      .filter((c) => heartsRankValue(c.rank) < currHigh)
      .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
    const over = legal
      .filter((c) => heartsRankValue(c.rank) > currHigh)
      .sort((a, b) => heartsRankValue(a.rank) - heartsRankValue(b.rank));

    if (pursuingMoon) {
      if (over.length > 0) {
        return over[over.length - 1]!.id;
      }
      return under[under.length - 1]!.id;
    }

    // Immediate safe dump of Q♠ underneath A♠ or K♠
    if (
      leadSuit === 3 &&
      currHigh > 12 &&
      under.some((c) => c.id === QUEEN_OF_SPADES_ID)
    ) {
      return QUEEN_OF_SPADES_ID;
    }

    // Stop opponent Moon attempt: win point trick if current winner is the shooter
    if (
      stopperSeat !== null &&
      currentWinner === stopperSeat &&
      trickPts > 0 &&
      over.length > 0
    ) {
      const safeOver = over.filter((c) => c.id !== QUEEN_OF_SPADES_ID);
      return (safeOver[0] ?? over[0])!.id;
    }

    const spadeDanger =
      leadSuit === 3 && !queenPlayed && !isFourthSeat && currHigh < 12;

    if (isFourthSeat) {
      if (trickPts === 0) {
        // Safe to dump highest non-Q♠ card for 0 points!
        const nonQueen = [...legal]
          .filter((c) => c.id !== QUEEN_OF_SPADES_ID)
          .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
        if (nonQueen[0]) {
          return nonQueen[0].id;
        }
        return legal[0]!.id;
      }
      if (under.length > 0) {
        return under[0]!.id;
      }
      // Forced to take points as 4th seat: dump highest non-penalty card
      const overDesc = [...over].sort((a, b) => {
        const penDiff = cardPenaltyPoints(a) - cardPenaltyPoints(b);
        if (penDiff !== 0) return penDiff;
        return heartsRankValue(b.rank) - heartsRankValue(a.rank);
      });
      return overDesc[0]!.id;
    }

    // 2nd or 3rd seat
    if (trickPts > 0 || spadeDanger || ctx.trickIndex > 0) {
      if (under.length > 0) {
        return under[0]!.id;
      }
      // Forced over: avoid playing Q♠ when lower/safer over exists, play smallest over
      const overSafe = [...over].sort((a, b) => {
        const qa = a.id === QUEEN_OF_SPADES_ID ? 1 : 0;
        const qb = b.id === QUEEN_OF_SPADES_ID ? 1 : 0;
        if (qa !== qb) return qa - qb;
        return heartsRankValue(a.rank) - heartsRankValue(b.rank);
      });
      return overSafe[0]!.id;
    }

    // Trick 1 following Clubs with 0 points so far (and 2nd/3rd seat): dump high Club (except if afraid of rare void)
    if (under.length > 0) {
      return under[0]!.id;
    }
    return over[over.length - 1]!.id;
  }

  // Void in led suit -> Slough!
  if (pursuingMoon) {
    // Discard weakest low non-Heart card
    const keepSort = [...legal].sort((a, b) => {
      const penDiff = cardPenaltyPoints(a) - cardPenaltyPoints(b);
      if (penDiff !== 0) return penDiff;
      return heartsRankValue(a.rank) - heartsRankValue(b.rank);
    });
    return keepSort[0]!.id;
  }

  // If stopping Moon and trick currently has 0 points & shooter is winning, throw a Heart to spoil their Moon!
  if (
    stopperSeat !== null &&
    currentWinner === stopperSeat &&
    trickPts === 0
  ) {
    const highHeart = legal
      .filter((c) => c.suit === 2)
      .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
    if (highHeart[0]) {
      return highHeart[0].id;
    }
  }

  const sloughSorted = [...legal].sort((a, b) => {
    const priority = (c: Card): number => {
      if (c.id === QUEEN_OF_SPADES_ID) return 10000;
      if (c.suit === 3 && (c.rank === 1 || c.rank === 13)) {
        return 8000 + heartsRankValue(c.rank) * 20;
      }
      if (c.suit === 2) {
        return 5000 + heartsRankValue(c.rank) * 30;
      }
      const len = suitCounts[c.suit];
      return 1000 + heartsRankValue(c.rank) * 25 + (14 - len) * 15;
    };
    const pd = priority(b) - priority(a);
    if (pd !== 0) return pd;
    return b.id - a.id;
  });

  return sloughSorted[0]!.id;
}
