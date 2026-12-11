import { createSpiderDeck } from './prng';
import type {
  Rank,
  SpiderBackId,
  SpiderCard,
  SpiderCompletedRun,
  SpiderDifficulty,
  SpiderDifficultyStats,
  SpiderOptions,
  SpiderSerializedGame,
  SpiderSettings,
  SpiderStats,
  SpiderTableauCard,
  Suit,
} from './types';

export const SPIDER_BACK_IDS: readonly SpiderBackId[] = [
  54, 55, 60, 61, 58, 59, 56, 57, 62, 63, 64, 65,
] as const;

export const DEFAULT_SPIDER_BACK_ID: SpiderBackId = 54;

export const DEFAULT_SPIDER_DIFFICULTY: SpiderDifficulty = 1;

export const DEFAULT_SPIDER_OPTIONS: SpiderOptions = {
  sound: true,
  showScore: true,
  outlineDragging: false,
  animateDeal: true,
  autoSave: false,
};

export const DEFAULT_DIFFICULTY_STATS: SpiderDifficultyStats = {
  wins: 0,
  losses: 0,
  highScore: 0,
  maxWinStreak: 0,
  maxLossStreak: 0,
  currentStreak: 0,
};

export const DEFAULT_SPIDER_STATS: SpiderStats = {
  1: { ...DEFAULT_DIFFICULTY_STATS },
  2: { ...DEFAULT_DIFFICULTY_STATS },
  4: { ...DEFAULT_DIFFICULTY_STATS },
};

export const DEFAULT_SPIDER_SETTINGS: SpiderSettings = {
  version: 1,
  difficulty: DEFAULT_SPIDER_DIFFICULTY,
  options: DEFAULT_SPIDER_OPTIONS,
  backId: DEFAULT_SPIDER_BACK_ID,
  stats: DEFAULT_SPIDER_STATS,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0
    ? value
    : fallback;
}

function readSignedInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isInteger(value) ? value : fallback;
}

function sanitizeDifficultyStats(raw: unknown): SpiderDifficultyStats {
  const obj = isPlainObject(raw) ? raw : {};
  return {
    wins: readNonNegativeInt(obj.wins, 0),
    losses: readNonNegativeInt(obj.losses, 0),
    highScore: readNonNegativeInt(obj.highScore, 0),
    maxWinStreak: readNonNegativeInt(obj.maxWinStreak, 0),
    maxLossStreak: readNonNegativeInt(obj.maxLossStreak, 0),
    currentStreak: readSignedInt(obj.currentStreak, 0),
  };
}

export function sanitizeSpiderDifficulty(raw: unknown): SpiderDifficulty {
  return raw === 1 || raw === 2 || raw === 4
    ? raw
    : DEFAULT_SPIDER_DIFFICULTY;
}

export function sanitizeSpiderOptions(raw: unknown): SpiderOptions {
  const obj = isPlainObject(raw) ? raw : {};
  return {
    sound:
      typeof obj.sound === 'boolean' ? obj.sound : DEFAULT_SPIDER_OPTIONS.sound,
    showScore:
      typeof obj.showScore === 'boolean'
        ? obj.showScore
        : DEFAULT_SPIDER_OPTIONS.showScore,
    outlineDragging:
      typeof obj.outlineDragging === 'boolean'
        ? obj.outlineDragging
        : DEFAULT_SPIDER_OPTIONS.outlineDragging,
    animateDeal:
      typeof obj.animateDeal === 'boolean'
        ? obj.animateDeal
        : DEFAULT_SPIDER_OPTIONS.animateDeal,
    autoSave:
      typeof obj.autoSave === 'boolean'
        ? obj.autoSave
        : DEFAULT_SPIDER_OPTIONS.autoSave,
  };
}

export function sanitizeSpiderSettings(raw: unknown): SpiderSettings {
  const obj = isPlainObject(raw) ? raw : {};
  const rawStats = isPlainObject(obj.stats) ? obj.stats : {};

  const difficulty = sanitizeSpiderDifficulty(obj.difficulty);
  const options = sanitizeSpiderOptions(obj.options);
  const backId =
    typeof obj.backId === 'number' &&
    (SPIDER_BACK_IDS as readonly number[]).includes(obj.backId)
      ? (obj.backId as SpiderBackId)
      : DEFAULT_SPIDER_BACK_ID;

  return {
    version: 1,
    difficulty,
    options,
    backId,
    stats: {
      1: sanitizeDifficultyStats(rawStats['1']),
      2: sanitizeDifficultyStats(rawStats['2']),
      4: sanitizeDifficultyStats(rawStats['4']),
    },
  };
}

function parseSpiderCard(raw: unknown): SpiderCard | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  const { uid, cardId, suit, rank } = raw;
  if (
    typeof uid !== 'number' ||
    !Number.isInteger(uid) ||
    uid < 0 ||
    uid > 103
  ) {
    return null;
  }
  if (
    suit !== 0 &&
    suit !== 1 &&
    suit !== 2 &&
    suit !== 3
  ) {
    return null;
  }
  if (
    typeof rank !== 'number' ||
    !Number.isInteger(rank) ||
    rank < 1 ||
    rank > 13
  ) {
    return null;
  }
  const expectedCardId = suit * 13 + rank;
  if (cardId !== expectedCardId) {
    return null;
  }
  return {
    uid,
    cardId,
    suit: suit as Suit,
    rank: rank as Rank,
  };
}

export function sanitizeSpiderSavedGame(
  raw: unknown,
): SpiderSerializedGame | null {
  if (!isPlainObject(raw) || raw.version !== 1) {
    return null;
  }
  if (raw.difficulty !== 1 && raw.difficulty !== 2 && raw.difficulty !== 4) {
    return null;
  }
  if (typeof raw.seed !== 'number' || !Number.isInteger(raw.seed)) {
    return null;
  }
  if (
    typeof raw.score !== 'number' ||
    !Number.isInteger(raw.score) ||
    raw.score < 0
  ) {
    return null;
  }
  if (
    typeof raw.moves !== 'number' ||
    !Number.isInteger(raw.moves) ||
    raw.moves < 0
  ) {
    return null;
  }
  if (typeof raw.won !== 'boolean') {
    return null;
  }
  if (!Array.isArray(raw.tableau) || raw.tableau.length !== 10) {
    return null;
  }
  if (
    !Array.isArray(raw.stock) ||
    raw.stock.length > 50 ||
    raw.stock.length % 10 !== 0
  ) {
    return null;
  }
  if (!Array.isArray(raw.completedRuns) || raw.completedRuns.length > 8) {
    return null;
  }

  const expectedByUid = new Map<number, SpiderCard>();
  for (const card of createSpiderDeck(raw.difficulty)) {
    expectedByUid.set(card.uid, card);
  }
  const seenUids = new Set<number>();

  const validateCardOwnership = (card: SpiderCard | null): card is SpiderCard => {
    if (!card || seenUids.has(card.uid)) {
      return false;
    }
    const expected = expectedByUid.get(card.uid);
    if (
      !expected ||
      expected.suit !== card.suit ||
      expected.rank !== card.rank ||
      expected.cardId !== card.cardId
    ) {
      return false;
    }
    seenUids.add(card.uid);
    return true;
  };

  const tableau: SpiderTableauCard[][] = [];
  for (let col = 0; col < 10; col++) {
    const rawCol: unknown = raw.tableau[col];
    if (!Array.isArray(rawCol)) {
      return null;
    }
    const parsedCol: SpiderTableauCard[] = [];
    for (const item of rawCol) {
      if (!isPlainObject(item) || typeof item.faceUp !== 'boolean') {
        return null;
      }
      const card = parseSpiderCard(item.card);
      if (!validateCardOwnership(card)) {
        return null;
      }
      parsedCol.push({ card, faceUp: item.faceUp });
    }
    tableau.push(parsedCol);
  }

  const stock: SpiderCard[] = [];
  for (const rawCard of raw.stock) {
    const card = parseSpiderCard(rawCard);
    if (!validateCardOwnership(card)) {
      return null;
    }
    stock.push(card);
  }

  const completedRuns: SpiderCompletedRun[] = [];
  for (const rawRun of raw.completedRuns) {
    if (!isPlainObject(rawRun)) {
      return null;
    }
    const { suit, cards } = rawRun;
    if (suit !== 0 && suit !== 1 && suit !== 2 && suit !== 3) {
      return null;
    }
    if (!Array.isArray(cards) || cards.length !== 13) {
      return null;
    }
    const parsedCards: SpiderCard[] = [];
    for (let k = 0; k < 13; k++) {
      const card = parseSpiderCard(cards[k]);
      if (
        !validateCardOwnership(card) ||
        card.suit !== suit ||
        card.rank !== 13 - k
      ) {
        return null;
      }
      parsedCards.push(card);
    }
    completedRuns.push({ suit, cards: parsedCards });
  }

  if (seenUids.size !== 104) {
    return null;
  }

  return {
    version: 1,
    difficulty: raw.difficulty,
    seed: raw.seed,
    tableau,
    stock,
    completedRuns,
    score: raw.score,
    moves: raw.moves,
    won: raw.won,
  };
}
