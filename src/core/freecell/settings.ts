import type {
  FreecellOptions,
  FreecellSettings,
  FreecellStats,
  SessionStats,
} from './types';

export const DEFAULT_FREECELL_OPTIONS: Readonly<FreecellOptions> = {
  displayMessages: true,
  quickPlay: false,
  doubleClickEmptyFreeCell: true,
};

export const DEFAULT_FREECELL_STATS: Readonly<FreecellStats> = {
  totalWon: 0,
  totalLost: 0,
  bestWinStreak: 0,
  bestLossStreak: 0,
  currentStreak: 0,
};

export const DEFAULT_SESSION_STATS: Readonly<SessionStats> = {
  sessionWon: 0,
  sessionLost: 0,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.trunc(value);
}

function toSignedInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.trunc(value);
}

export function sanitizeFreecellSettings(raw: unknown): FreecellSettings {
  const obj = isPlainObject(raw) ? raw : {};
  const rawOptions = isPlainObject(obj.options) ? obj.options : {};
  const rawStats = isPlainObject(obj.stats) ? obj.stats : {};

  const options: FreecellOptions = {
    displayMessages:
      typeof rawOptions.displayMessages === 'boolean'
        ? rawOptions.displayMessages
        : DEFAULT_FREECELL_OPTIONS.displayMessages,
    quickPlay:
      typeof rawOptions.quickPlay === 'boolean'
        ? rawOptions.quickPlay
        : DEFAULT_FREECELL_OPTIONS.quickPlay,
    doubleClickEmptyFreeCell:
      typeof rawOptions.doubleClickEmptyFreeCell === 'boolean'
        ? rawOptions.doubleClickEmptyFreeCell
        : DEFAULT_FREECELL_OPTIONS.doubleClickEmptyFreeCell,
  };

  const totalWon = toNonNegInt(rawStats.totalWon, 0);
  const totalLost = toNonNegInt(rawStats.totalLost, 0);
  let currentStreak = toSignedInt(rawStats.currentStreak, 0);
  if (currentStreak > totalWon) {
    currentStreak = totalWon;
  } else if (currentStreak < -totalLost) {
    currentStreak = -totalLost;
  }

  const bestWinStreak = Math.min(
    totalWon,
    Math.max(
      toNonNegInt(rawStats.bestWinStreak, 0),
      currentStreak > 0 ? currentStreak : 0,
    ),
  );
  const bestLossStreak = Math.min(
    totalLost,
    Math.max(
      toNonNegInt(rawStats.bestLossStreak, 0),
      currentStreak < 0 ? -currentStreak : 0,
    ),
  );

  return {
    version: 1,
    options,
    stats: {
      totalWon,
      totalLost,
      bestWinStreak,
      bestLossStreak,
      currentStreak,
    },
  };
}

export function recordWin(
  stats: FreecellStats,
  session: SessionStats,
): { stats: FreecellStats; session: SessionStats } {
  const nextCurrent = stats.currentStreak > 0 ? stats.currentStreak + 1 : 1;
  return {
    stats: {
      totalWon: stats.totalWon + 1,
      totalLost: stats.totalLost,
      bestWinStreak: Math.max(stats.bestWinStreak, nextCurrent),
      bestLossStreak: stats.bestLossStreak,
      currentStreak: nextCurrent,
    },
    session: {
      sessionWon: session.sessionWon + 1,
      sessionLost: session.sessionLost,
    },
  };
}

export function recordLoss(
  stats: FreecellStats,
  session: SessionStats,
): { stats: FreecellStats; session: SessionStats } {
  const nextCurrent = stats.currentStreak < 0 ? stats.currentStreak - 1 : -1;
  return {
    stats: {
      totalWon: stats.totalWon,
      totalLost: stats.totalLost + 1,
      bestWinStreak: stats.bestWinStreak,
      bestLossStreak: Math.max(stats.bestLossStreak, -nextCurrent),
      currentStreak: nextCurrent,
    },
    session: {
      sessionWon: session.sessionWon,
      sessionLost: session.sessionLost + 1,
    },
  };
}

export function clearAllStats(): {
  stats: FreecellStats;
  session: SessionStats;
} {
  return {
    stats: { ...DEFAULT_FREECELL_STATS },
    session: { ...DEFAULT_SESSION_STATS },
  };
}

export function computeWinPercent(won: number, lost: number): number {
  const total = won + lost;
  if (total <= 0) {
    return 0;
  }
  return Math.round((won * 100) / total);
}
