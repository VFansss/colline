import {
  DEFAULT_OPTIONS,
  DEFAULT_SOLITAIRE_BACK_ID,
  type SolitaireBackId,
  type SolitaireOptions,
} from '../solitaire';

/**
 * Minimal subset of Web Storage used by the pure settings store so unit tests
 * and fallback memory stores work without DOM or global window access.
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key?(index: number): string | null;
  readonly length?: number;
}

export type SupportedLocale = 'it' | 'en';

export interface WindowBounds {
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
}

export interface WindowPref {
  readonly maximized: boolean;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface DisplaySettings {
  readonly largeCards: boolean;
  readonly defaultMaximized: boolean;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  largeCards: false,
  defaultMaximized: false,
};

export interface GlobalUiSettings {
  readonly version: 1;
  readonly locale: SupportedLocale | null;
  readonly activeGame: string | null;
  readonly display: DisplaySettings;
  readonly windowPrefs: Readonly<Record<string, WindowPref>>;
}

export interface SolitaireSettings {
  readonly version: 1;
  readonly options: SolitaireOptions;
  readonly backId: SolitaireBackId;
}

export const DEFAULT_GLOBAL_UI_SETTINGS: GlobalUiSettings = {
  version: 1,
  locale: null,
  activeGame: null,
  display: { ...DEFAULT_DISPLAY_SETTINGS },
  windowPrefs: {},
};

export const DEFAULT_SOLITAIRE_SETTINGS: SolitaireSettings = {
  version: 1,
  options: { ...DEFAULT_OPTIONS },
  backId: DEFAULT_SOLITAIRE_BACK_ID,
};
