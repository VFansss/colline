import { chooseAiCard, choosePassCards } from './ai';
import { createPrng, shuffleDeck, sortHeartsHand } from './prng';
import {
  computeHandFinalScores,
  determineGameWinners,
  getLegalCards,
  getPassDirection,
  getPassTarget,
  resolveTrickWinner,
  validatePlay,
} from './rules';
import { DEFAULT_TARGET_SCORE } from './settings';
import {
  QUEEN_OF_SPADES_ID,
  TWO_OF_CLUBS_ID,
  nextSeat,
  type Card,
  type CollectTrickResult,
  type HandScoreRecord,
  type HeartsHudSnapshot,
  type HeartsMoveError,
  type HeartsPhase,
  type HeartsState,
  type PassDirection,
  type PlayCardResult,
  type PlayedCard,
  type Seat,
} from './types';

function deriveHandSeed(gameSeed: number, handNumber: number): number {
  const rng = createPrng((gameSeed ^ Math.imul(handNumber | 0, 0x9e3779b9)) | 0);
  return rng.nextUint32() | 0;
}

function findTwoClubsHolder(
  hands: readonly [readonly Card[], readonly Card[], readonly Card[], readonly Card[]],
): Seat {
  for (let s = 0; s < 4; s++) {
    if (hands[s]?.some((c) => c.id === TWO_OF_CLUBS_ID)) {
      return s as Seat;
    }
  }
  return 0;
}

export class HeartsEngine {
  private gameSeed = 1;
  private handSeed = 1;
  private targetScore = DEFAULT_TARGET_SCORE;
  private handNumber = 1;
  private passDirection: PassDirection = 'left';
  private phase: HeartsPhase = 'passing';
  private hands: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  private selectedPassIds: number[] = [];
  private aiPassIds: [number[], number[], number[], number[]] = [[], [], [], []];
  private receivedCardIds: number[] = [];
  private turnSeat: Seat = 0;
  private trickIndex = 0;
  private currentTrick: PlayedCard[] = [];
  private trickWinner: Seat | null = null;
  private trickPoints = 0;
  private heartsBroken = false;
  private playedCardIds = new Set<number>();
  private handPoints: [number, number, number, number] = [0, 0, 0, 0];
  private totalScores: [number, number, number, number] = [0, 0, 0, 0];
  private scoreHistory: HandScoreRecord[] = [];
  private lastMoonShooter: Seat | null = null;
  private winners: Seat[] = [];
  private lastError: HeartsMoveError | null = null;

  constructor(
    seed = 0x13572468,
    targetScore = DEFAULT_TARGET_SCORE,
  ) {
    this.newGame(seed, targetScore);
  }

  newGame(
    seed = this.gameSeed,
    targetScore = this.targetScore,
  ): void {
    this.gameSeed = seed | 0;
    this.targetScore =
      Number.isInteger(targetScore) && targetScore >= 25
        ? targetScore
        : DEFAULT_TARGET_SCORE;
    this.handNumber = 1;
    this.totalScores = [0, 0, 0, 0];
    this.scoreHistory = [];
    this.lastMoonShooter = null;
    this.winners = [];
    this.dealCurrentHand();
  }

  dealNextHand(): boolean {
    if (this.phase !== 'hand_over') {
      return false;
    }
    this.handNumber++;
    this.lastMoonShooter = null;
    this.dealCurrentHand();
    return true;
  }

  private dealCurrentHand(): void {
    this.handSeed = deriveHandSeed(this.gameSeed, this.handNumber);
    const deck = shuffleDeck(this.handSeed);
    const dealt: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
    for (let i = 0; i < 52; i++) {
      const seat = (i % 4) as Seat;
      dealt[seat].push(deck[i]!);
    }

    this.hands = [
      sortHeartsHand(dealt[0]),
      sortHeartsHand(dealt[1]),
      sortHeartsHand(dealt[2]),
      sortHeartsHand(dealt[3]),
    ];

    this.passDirection = getPassDirection(this.handNumber);
    this.selectedPassIds = [];
    this.receivedCardIds = [];
    this.trickIndex = 0;
    this.currentTrick = [];
    this.trickWinner = null;
    this.trickPoints = 0;
    this.heartsBroken = false;
    this.playedCardIds.clear();
    this.handPoints = [0, 0, 0, 0];
    this.lastError = null;

    if (this.passDirection === 'hold') {
      this.phase = 'playing';
      this.aiPassIds = [[], [], [], []];
      this.turnSeat = findTwoClubsHolder(this.hands);
    } else {
      this.phase = 'passing';
      this.aiPassIds = [
        [],
        choosePassCards(this.hands[1], this.passDirection),
        choosePassCards(this.hands[2], this.passDirection),
        choosePassCards(this.hands[3], this.passDirection),
      ];
      this.turnSeat = 0;
    }
  }

  togglePassCard(cardId: number): boolean {
    if (this.phase !== 'passing') {
      return false;
    }
    if (!this.hands[0].some((c) => c.id === cardId)) {
      return false;
    }
    const existingIdx = this.selectedPassIds.indexOf(cardId);
    if (existingIdx >= 0) {
      this.selectedPassIds.splice(existingIdx, 1);
      this.lastError = null;
      return true;
    }
    if (this.selectedPassIds.length >= 3) {
      return false;
    }
    this.selectedPassIds.push(cardId);
    this.lastError = null;
    return true;
  }

  confirmPass(): boolean {
    if (
      this.phase !== 'passing' ||
      this.passDirection === 'hold' ||
      this.selectedPassIds.length !== 3
    ) {
      return false;
    }

    const outgoingIds: [readonly number[], readonly number[], readonly number[], readonly number[]] = [
      [...this.selectedPassIds],
      [...this.aiPassIds[1]],
      [...this.aiPassIds[2]],
      [...this.aiPassIds[3]],
    ];

    const outgoingCards: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
    for (let s = 0; s < 4; s++) {
      const seat = s as Seat;
      const pickSet = new Set(outgoingIds[seat]);
      const kept: Card[] = [];
      for (const card of this.hands[seat]) {
        if (pickSet.has(card.id)) {
          outgoingCards[seat].push(card);
        } else {
          kept.push(card);
        }
      }
      this.hands[seat] = kept;
    }

    let southReceived: Card[] = [];
    for (let s = 0; s < 4; s++) {
      const fromSeat = s as Seat;
      const toSeat = getPassTarget(fromSeat, this.passDirection);
      this.hands[toSeat].push(...outgoingCards[fromSeat]);
      if (toSeat === 0) {
        southReceived = outgoingCards[fromSeat];
      }
    }

    this.hands = [
      sortHeartsHand(this.hands[0]),
      sortHeartsHand(this.hands[1]),
      sortHeartsHand(this.hands[2]),
      sortHeartsHand(this.hands[3]),
    ];

    this.selectedPassIds = [];
    this.aiPassIds = [[], [], [], []];
    this.receivedCardIds = southReceived.map((c) => c.id);
    this.phase = 'pass_review';
    this.turnSeat = findTwoClubsHolder(this.hands);
    this.lastError = null;
    return true;
  }

  acceptReceivedCards(): boolean {
    if (this.phase !== 'pass_review') {
      return false;
    }
    this.receivedCardIds = [];
    this.phase = 'playing';
    this.lastError = null;
    return true;
  }

  getLegalCardIdsForSeat(seat: Seat): number[] {
    if (this.phase !== 'playing' || this.turnSeat !== seat) {
      return [];
    }
    return getLegalCards(
      this.hands[seat],
      this.currentTrick,
      this.trickIndex,
      this.heartsBroken,
    ).map((c) => c.id);
  }

  playCard(seat: Seat, cardId: number): PlayCardResult {
    if (this.phase !== 'playing' || this.turnSeat !== seat) {
      this.lastError = 'not_your_turn';
      return { ok: false, error: 'not_your_turn' };
    }

    const hand = this.hands[seat];
    const validation = validatePlay(
      hand,
      cardId,
      this.currentTrick,
      this.trickIndex,
      this.heartsBroken,
    );
    if (!validation.ok) {
      this.lastError = validation.error;
      return { ok: false, error: validation.error };
    }

    const card = validation.card;
    this.lastError = null;
    this.hands[seat] = hand.filter((c) => c.id !== card.id);
    this.currentTrick.push({ seat, card });
    this.playedCardIds.add(card.id);

    let justBrokeHearts = false;
    if (!this.heartsBroken && card.suit === 2) {
      this.heartsBroken = true;
      justBrokeHearts = true;
    }

    const playedQueenOfSpades = card.id === QUEEN_OF_SPADES_ID;

    if (this.currentTrick.length === 4) {
      const resolved = resolveTrickWinner(this.currentTrick);
      this.phase = 'trick_complete';
      this.trickWinner = resolved.winner;
      this.trickPoints = resolved.points;
      return {
        ok: true,
        card,
        trickCompleted: true,
        trickWinner: resolved.winner,
        trickPoints: resolved.points,
        justBrokeHearts,
        playedQueenOfSpades,
      };
    }

    this.turnSeat = nextSeat(seat);
    return {
      ok: true,
      card,
      trickCompleted: false,
      trickWinner: null,
      trickPoints: 0,
      justBrokeHearts,
      playedQueenOfSpades,
    };
  }

  stepAiTurn(): PlayCardResult | null {
    if (this.phase !== 'playing' || this.turnSeat === 0) {
      return null;
    }
    const seat = this.turnSeat;
    const chosenId = chooseAiCard({
      seat,
      hand: this.hands[seat],
      trick: this.currentTrick,
      trickIndex: this.trickIndex,
      heartsBroken: this.heartsBroken,
      handPoints: this.handPoints,
      playedCardIds: this.playedCardIds,
    });
    return this.playCard(seat, chosenId);
  }

  collectTrick(): CollectTrickResult | null {
    if (this.phase !== 'trick_complete' || this.trickWinner === null) {
      return null;
    }
    const winner = this.trickWinner;
    this.handPoints[winner] += this.trickPoints;
    this.currentTrick = [];
    this.trickWinner = null;
    this.trickPoints = 0;
    this.trickIndex++;

    if (this.trickIndex >= 13) {
      const { scores, moonShooter } = computeHandFinalScores(this.handPoints);
      this.totalScores = [
        this.totalScores[0] + scores[0],
        this.totalScores[1] + scores[1],
        this.totalScores[2] + scores[2],
        this.totalScores[3] + scores[3],
      ];
      this.scoreHistory.push({
        handNumber: this.handNumber,
        points: scores,
        moonShooter,
      });
      this.lastMoonShooter = moonShooter;

      const reachedTarget = this.totalScores.some(
        (score) => score >= this.targetScore,
      );
      if (reachedTarget) {
        this.phase = 'game_over';
        this.winners = determineGameWinners(this.totalScores);
      } else {
        this.phase = 'hand_over';
        this.winners = [];
      }

      return {
        handEnded: true,
        gameOver: this.phase === 'game_over',
        handScores: scores,
        moonShooter,
        totalScores: [...this.totalScores],
        winners: [...this.winners],
      };
    }

    this.turnSeat = winner;
    this.phase = 'playing';
    return {
      handEnded: false,
      gameOver: false,
      handScores: null,
      moonShooter: null,
      totalScores: [...this.totalScores],
      winners: [],
    };
  }

  getState(): HeartsState {
    return {
      gameSeed: this.gameSeed,
      handSeed: this.handSeed,
      targetScore: this.targetScore,
      handNumber: this.handNumber,
      passDirection: this.passDirection,
      phase: this.phase,
      hands: [
        [...this.hands[0]],
        [...this.hands[1]],
        [...this.hands[2]],
        [...this.hands[3]],
      ],
      selectedPassIds: [...this.selectedPassIds],
      aiPassIds: [
        [...this.aiPassIds[0]],
        [...this.aiPassIds[1]],
        [...this.aiPassIds[2]],
        [...this.aiPassIds[3]],
      ],
      receivedCardIds: [...this.receivedCardIds],
      turnSeat: this.turnSeat,
      trickIndex: this.trickIndex,
      currentTrick: [...this.currentTrick],
      trickWinner: this.trickWinner,
      trickPoints: this.trickPoints,
      heartsBroken: this.heartsBroken,
      handPoints: [
        this.handPoints[0],
        this.handPoints[1],
        this.handPoints[2],
        this.handPoints[3],
      ],
      totalScores: [
        this.totalScores[0],
        this.totalScores[1],
        this.totalScores[2],
        this.totalScores[3],
      ],
      scoreHistory: [...this.scoreHistory],
      lastMoonShooter: this.lastMoonShooter,
      winners: [...this.winners],
      lastError: this.lastError,
    };
  }

  getHudSnapshot(): HeartsHudSnapshot {
    return {
      phase: this.phase,
      handNumber: this.handNumber,
      passDirection: this.passDirection,
      selectedPassCount: this.selectedPassIds.length,
      turnSeat: this.turnSeat,
      trickIndex: this.trickIndex,
      trickLeader: this.currentTrick[0]?.seat ?? null,
      trickWinner: this.trickWinner,
      heartsBroken: this.heartsBroken,
      handPoints: [
        this.handPoints[0],
        this.handPoints[1],
        this.handPoints[2],
        this.handPoints[3],
      ],
      totalScores: [
        this.totalScores[0],
        this.totalScores[1],
        this.totalScores[2],
        this.totalScores[3],
      ],
      scoreHistory: [...this.scoreHistory],
      lastMoonShooter: this.lastMoonShooter,
      winners: [...this.winners],
      lastError: this.lastError,
      hasTwoOfClubs: this.hands[0].some((c) => c.id === TWO_OF_CLUBS_ID),
      targetScore: this.targetScore,
    };
  }
}
