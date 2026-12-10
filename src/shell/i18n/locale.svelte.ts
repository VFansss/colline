import { m } from '../../paraglide/messages';
import {
  baseLocale,
  extractLocaleFromNavigator,
  localStorageKey,
  overwriteGetLocale,
  setLocale,
  toLocale,
  type Locale,
} from '../../paraglide/runtime';

function detectInitialLocale(): Locale {
  if (typeof window !== 'undefined') {
    try {
      const stored = toLocale(localStorage.getItem(localStorageKey));
      if (stored) {
        return stored;
      }
    } catch {
      // Storage access may be restricted under sandboxed/file origins
    }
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
  try {
    setLocale(next, { reload: false });
  } catch {
    // Ignore storage errors if origin forbids persistence
  }
  syncDocumentMetadata();
}

export function resetToBrowserLocale(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(localStorageKey);
    } catch {
      // Ignore storage errors
    }
  }
  const detected = extractLocaleFromNavigator() ?? baseLocale;
  activeLocale = detected;
  syncDocumentMetadata();
}
