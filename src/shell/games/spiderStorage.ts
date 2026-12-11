import {
  sanitizeSpiderSavedGame,
  sanitizeSpiderSettings,
  type SpiderSerializedGame,
  type SpiderSettings,
} from '../../core/spider';
import { GLOBAL_SETTINGS_NAME, appSettingsStore } from '../storage';

export const SPIDER_GAME_ID = 'spider';
export const SPIDER_SAVED_GAME_NAME = 'savedGame';

export function loadSpiderSettings(): SpiderSettings {
  return appSettingsStore.readGame(
    SPIDER_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeSpiderSettings,
  );
}

export function saveSpiderSettings(next: SpiderSettings): boolean {
  return appSettingsStore.writeGame(
    SPIDER_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeSpiderSettings(next),
  );
}

export function loadSavedSpiderGame(): SpiderSerializedGame | null {
  return appSettingsStore.readGame(
    SPIDER_GAME_ID,
    SPIDER_SAVED_GAME_NAME,
    sanitizeSpiderSavedGame,
  );
}

export function saveSavedSpiderGame(game: SpiderSerializedGame): boolean {
  const sanitized = sanitizeSpiderSavedGame(game);
  if (!sanitized) {
    return false;
  }
  return appSettingsStore.writeGame(
    SPIDER_GAME_ID,
    SPIDER_SAVED_GAME_NAME,
    sanitized,
  );
}

export function hasSavedSpiderGame(): boolean {
  return loadSavedSpiderGame() !== null;
}
