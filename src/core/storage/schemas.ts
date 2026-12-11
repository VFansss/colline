import {
  DEFAULT_OPTIONS,
  DEFAULT_SOLITAIRE_BACK_ID,
  SOLITAIRE_BACK_IDS,
  type SolitaireBackId,
} from '../solitaire';
import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_GLOBAL_UI_SETTINGS,
  type DisplaySettings,
  type GlobalUiSettings,
  type SolitaireSettings,
  type WindowPref,
} from './types';

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeKey(key: string): boolean {
  return (
    key.length > 0 &&
    key !== '__proto__' &&
    key !== 'constructor' &&
    key !== 'prototype'
  );
}

export function sanitizeGlobalUiSettings(raw: unknown): GlobalUiSettings {
  if (!isPlainObject(raw)) {
    return {
      ...DEFAULT_GLOBAL_UI_SETTINGS,
      display: { ...DEFAULT_DISPLAY_SETTINGS },
      windowPrefs: {},
    };
  }

  const locale = raw.locale === 'it' || raw.locale === 'en' ? raw.locale : null;
  const activeGame =
    typeof raw.activeGame === 'string' && raw.activeGame.trim().length > 0
      ? raw.activeGame
      : null;

  const rawDisplay = isPlainObject(raw.display) ? raw.display : {};
  const display: DisplaySettings = {
    largeCards:
      typeof rawDisplay.largeCards === 'boolean'
        ? rawDisplay.largeCards
        : DEFAULT_DISPLAY_SETTINGS.largeCards,
    defaultMaximized:
      typeof rawDisplay.defaultMaximized === 'boolean'
        ? rawDisplay.defaultMaximized
        : DEFAULT_DISPLAY_SETTINGS.defaultMaximized,
  };

  const windowPrefs: Record<string, WindowPref> = {};
  if (isPlainObject(raw.windowPrefs)) {
    for (const [winId, pref] of Object.entries(raw.windowPrefs)) {
      if (!isSafeKey(winId) || !isPlainObject(pref)) {
        continue;
      }
      if (typeof pref.maximized === 'boolean') {
        const sanitizedPref: WindowPref = {
          maximized: pref.maximized,
          ...(isFiniteInRange(pref.x, -10000, 10000) &&
          isFiniteInRange(pref.y, -10000, 10000)
            ? { x: Math.round(pref.x), y: Math.round(pref.y) }
            : {}),
          ...(isFiniteInRange(pref.width, 120, 10000) &&
          isFiniteInRange(pref.height, 120, 10000)
            ? { width: Math.round(pref.width), height: Math.round(pref.height) }
            : {}),
        };
        windowPrefs[winId] = sanitizedPref;
      }
    }
  }

  return {
    version: 1,
    locale,
    activeGame,
    display,
    windowPrefs,
  };
}

export function sanitizeSolitaireSettings(raw: unknown): SolitaireSettings {
  const obj = isPlainObject(raw) ? raw : {};
  const rawOptions = isPlainObject(obj.options) ? obj.options : {};

  const drawMode =
    rawOptions.drawMode === 1 || rawOptions.drawMode === 3
      ? rawOptions.drawMode
      : DEFAULT_OPTIONS.drawMode;

  const scoringMode =
    rawOptions.scoringMode === 'standard' ||
    rawOptions.scoringMode === 'vegas' ||
    rawOptions.scoringMode === 'none'
      ? rawOptions.scoringMode
      : DEFAULT_OPTIONS.scoringMode;

  const timed =
    typeof rawOptions.timed === 'boolean'
      ? rawOptions.timed
      : DEFAULT_OPTIONS.timed;

  const statusBar =
    typeof rawOptions.statusBar === 'boolean'
      ? rawOptions.statusBar
      : DEFAULT_OPTIONS.statusBar;

  const outlineDragging =
    typeof rawOptions.outlineDragging === 'boolean'
      ? rawOptions.outlineDragging
      : DEFAULT_OPTIONS.outlineDragging;

  const cumulativeScore =
    typeof rawOptions.cumulativeScore === 'boolean'
      ? rawOptions.cumulativeScore
      : DEFAULT_OPTIONS.cumulativeScore;

  const backId =
    typeof obj.backId === 'number' &&
    (SOLITAIRE_BACK_IDS as readonly number[]).includes(obj.backId)
      ? (obj.backId as SolitaireBackId)
      : DEFAULT_SOLITAIRE_BACK_ID;

  return {
    version: 1,
    options: {
      drawMode,
      scoringMode,
      timed,
      statusBar,
      outlineDragging,
      cumulativeScore,
    },
    backId,
  };
}
