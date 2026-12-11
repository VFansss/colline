import {
  sanitizeFreecellSettings,
  type FreecellSettings,
} from '../../core/freecell';
import { GLOBAL_SETTINGS_NAME, appSettingsStore } from '../storage';

export const FREECELL_GAME_ID = 'freecell';

export function loadFreecellSettings(): FreecellSettings {
  return appSettingsStore.readGame(
    FREECELL_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeFreecellSettings,
  );
}

export function saveFreecellSettings(next: FreecellSettings): boolean {
  return appSettingsStore.writeGame(
    FREECELL_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeFreecellSettings(next),
  );
}
