import {
  createSettingsStore,
  sanitizeGlobalUiSettings,
  sanitizeSolitaireSettings,
  type GlobalUiSettings,
  type SolitaireSettings,
  type StorageLike,
} from '../core/storage';

export const GLOBAL_SETTINGS_NAME = 'settings';
export const SOLITAIRE_GAME_ID = 'solitaire';

function probeBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const storage = window.localStorage;
    const probeKey = 'colline/__probe__';
    storage.setItem(probeKey, '1');
    storage.removeItem(probeKey);
    return storage;
  } catch {
    return null;
  }
}

export const appSettingsStore = createSettingsStore(probeBrowserStorage());

export function loadGlobalUiSettings(): GlobalUiSettings {
  return appSettingsStore.readGlobal(
    GLOBAL_SETTINGS_NAME,
    sanitizeGlobalUiSettings,
  );
}

export function saveGlobalUiSettings(next: GlobalUiSettings): boolean {
  return appSettingsStore.writeGlobal(
    GLOBAL_SETTINGS_NAME,
    sanitizeGlobalUiSettings(next),
  );
}

export function updateGlobalUiSettings(
  patch: Partial<GlobalUiSettings>,
): GlobalUiSettings {
  const current = loadGlobalUiSettings();
  const next = sanitizeGlobalUiSettings({
    version: 1,
    locale: patch.locale !== undefined ? patch.locale : current.locale,
    activeGame:
      patch.activeGame !== undefined ? patch.activeGame : current.activeGame,
    display: patch.display !== undefined ? patch.display : current.display,
    windowPrefs:
      patch.windowPrefs !== undefined
        ? { ...current.windowPrefs, ...patch.windowPrefs }
        : current.windowPrefs,
  });
  saveGlobalUiSettings(next);
  return next;
}

export function migrateLegacyLocaleStorage(legacyKey: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const raw = window.localStorage.getItem(legacyKey);
    if (raw === null) {
      return;
    }
    const current = loadGlobalUiSettings();
    if (!current.locale && (raw === 'it' || raw === 'en')) {
      saveGlobalUiSettings({ ...current, locale: raw });
    }
    window.localStorage.removeItem(legacyKey);
  } catch {
    // Storage access may be restricted under opaque or sandboxed origins
  }
}

export function loadSolitaireSettings(): SolitaireSettings {
  return appSettingsStore.readGame(
    SOLITAIRE_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeSolitaireSettings,
  );
}

export function saveSolitaireSettings(next: SolitaireSettings): boolean {
  return appSettingsStore.writeGame(
    SOLITAIRE_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeSolitaireSettings(next),
  );
}
