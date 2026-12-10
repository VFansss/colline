import { m } from '../../paraglide/messages';
import {
  baseLocale,
  extractLocaleFromNavigator,
  localStorageKey,
  overwriteGetLocale,
  toLocale,
  type Locale,
} from '../../paraglide/runtime';
import {
  loadGlobalUiSettings,
  migrateLegacyLocaleStorage,
  updateGlobalUiSettings,
} from '../storage';

migrateLegacyLocaleStorage(localStorageKey);

function detectInitialLocale(): Locale {
  const stored = toLocale(loadGlobalUiSettings().locale);
  if (stored) {
    return stored;
  }
  if (typeof window !== 'undefined') {
    const nav = extractLocaleFromNavigator();
    if (nav) {
      return nav;
    }
  }
  return baseLocale;
}

let activeLocale = $state<Locale>(detectInitialLocale());

overwriteGetLocale(() => activeLocale);

function syncDocumentMetadata(): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.lang = activeLocale;
  document.title = m.page_title();
}

syncDocumentMetadata();

export function getActiveLocale(): Locale {
  return activeLocale;
}

export function changeLocale(next: Locale): void {
  activeLocale = next;
  updateGlobalUiSettings({ locale: next });
  syncDocumentMetadata();
}

export function resetToBrowserLocale(): void {
  updateGlobalUiSettings({ locale: null });
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(localStorageKey);
    } catch {
      // Ignore storage errors under restricted origins
    }
  }
  const detected = extractLocaleFromNavigator() ?? baseLocale;
  activeLocale = detected;
  syncDocumentMetadata();
}
