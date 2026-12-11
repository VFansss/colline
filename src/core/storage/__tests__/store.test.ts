import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_GLOBAL_UI_SETTINGS,
  DEFAULT_SOLITAIRE_SETTINGS,
  MemoryStorage,
  createSettingsStore,
  sanitizeGlobalUiSettings,
  sanitizeSolitaireSettings,
  type StorageLike,
} from '../index';

describe('SettingsStore & schemas', () => {
  it('builds hierarchical global and per-game key paths', () => {
    const store = createSettingsStore(null);
    expect(store.globalKey('settings')).toBe('colline/global/settings');
    expect(store.gameDir('solitaire')).toBe('colline/games/solitaire');
    expect(store.gameKey('solitaire', 'settings')).toBe(
      'colline/games/solitaire/settings',
    );
    expect(store.gameKey('minesweeper', 'settings')).toBe(
      'colline/games/minesweeper/settings',
    );
  });

  it('rejects empty or path-traversal key segments', () => {
    const store = createSettingsStore(null);
    expect(() => store.globalKey('')).toThrow();
    expect(() => store.globalKey('   ')).toThrow();
    expect(() => store.globalKey('a/b')).toThrow();
    expect(() => store.globalKey('a\\b')).toThrow();
    expect(() => store.gameKey('..', 'settings')).toThrow();
    expect(() => store.gameKey('solitaire', '../global')).toThrow();
  });

  it('persists and isolates global settings and multiple game subdirs', () => {
    const backing = new MemoryStorage();
    const store = createSettingsStore(backing);

    expect(
      store.writeGlobal('settings', {
        version: 1,
        locale: 'en',
        activeGame: 'solitaire',
        display: { largeCards: true, defaultMaximized: false },
        windowPrefs: {
          solitaire: { maximized: true },
          minesweeper: { maximized: false },
        },
      }),
    ).toBe(true);

    expect(
      store.writeGame('solitaire', 'settings', {
        version: 1,
        options: {
          drawMode: 1,
          scoringMode: 'vegas',
          timed: false,
          statusBar: false,
          outlineDragging: true,
          cumulativeScore: true,
        },
        backId: 65,
      }),
    ).toBe(true);

    expect(
      store.writeGame('minesweeper', 'settings', { difficulty: 'expert' }),
    ).toBe(true);

    expect(backing.getItem('colline/global/settings')).toBeTruthy();
    expect(backing.getItem('colline/games/solitaire/settings')).toBeTruthy();
    expect(backing.getItem('colline/games/minesweeper/settings')).toBeTruthy();

    expect(store.readGlobal('settings', sanitizeGlobalUiSettings)).toEqual({
      version: 1,
      locale: 'en',
      activeGame: 'solitaire',
      display: { largeCards: true, defaultMaximized: false },
      windowPrefs: {
        solitaire: { maximized: true },
        minesweeper: { maximized: false },
      },
    });

    expect(
      store.readGame('solitaire', 'settings', sanitizeSolitaireSettings),
    ).toEqual({
      version: 1,
      options: {
        drawMode: 1,
        scoringMode: 'vegas',
        timed: false,
        statusBar: false,
        outlineDragging: true,
        cumulativeScore: true,
      },
      backId: 65,
    });

    expect(store.listGameKeys('solitaire')).toEqual(['settings']);
    expect(store.listGameKeys('minesweeper')).toEqual(['settings']);

    store.clearGame('solitaire');
    expect(store.listGameKeys('solitaire')).toEqual([]);
    expect(store.listGameKeys('minesweeper')).toEqual(['settings']);
    expect(store.readGlobal('settings', sanitizeGlobalUiSettings).locale).toBe(
      'en',
    );
  });

  it('persists and sanitizes optional window position and size bounds in global settings', () => {
    const backing = new MemoryStorage();
    const store = createSettingsStore(backing);

    expect(
      store.writeGlobal('settings', {
        version: 1,
        locale: 'it',
        activeGame: 'solitaire',
        display: DEFAULT_DISPLAY_SETTINGS,
        windowPrefs: {
          solitaire: {
            maximized: false,
            x: 120.4,
            y: 44.6,
            width: 640.2,
            height: 480.8,
          },
          language: {
            maximized: false,
            x: 20,
            y: 30,
          },
        },
      }),
    ).toBe(true);

    expect(store.readGlobal('settings', sanitizeGlobalUiSettings)).toEqual({
      version: 1,
      locale: 'it',
      activeGame: 'solitaire',
      display: DEFAULT_DISPLAY_SETTINGS,
      windowPrefs: {
        solitaire: {
          maximized: false,
          x: 120,
          y: 45,
          width: 640,
          height: 481,
        },
        language: {
          maximized: false,
          x: 20,
          y: 30,
        },
      },
    });

    expect(
      sanitizeGlobalUiSettings({
        version: 1,
        locale: 'en',
        activeGame: 'minesweeper',
        display: { largeCards: true, defaultMaximized: 'invalid' },
        windowPrefs: {
          partialPos: { maximized: false, x: 100 },
          tooSmallSize: {
            maximized: true,
            x: 10,
            y: 20,
            width: 50,
            height: 400,
          },
          nonFiniteSize: {
            maximized: false,
            x: 10,
            y: 20,
            width: Number.POSITIVE_INFINITY,
            height: 300,
          },
          outOfRangePos: {
            maximized: false,
            x: -20000,
            y: 10,
            width: 300,
            height: 300,
          },
        },
      }),
    ).toEqual({
      version: 1,
      locale: 'en',
      activeGame: 'minesweeper',
      display: { largeCards: true, defaultMaximized: false },
      windowPrefs: {
        partialPos: { maximized: false },
        tooSmallSize: { maximized: true, x: 10, y: 20 },
        nonFiniteSize: { maximized: false, x: 10, y: 20 },
        outOfRangePos: { maximized: false, width: 300, height: 300 },
      },
    });
  });

  it('sanitizes corrupt JSON and invalid fields per property', () => {
    const backing = new MemoryStorage();
    const store = createSettingsStore(backing);

    backing.setItem('colline/global/settings', '{corrupt json');
    expect(store.readGlobal('settings', sanitizeGlobalUiSettings)).toEqual(
      DEFAULT_GLOBAL_UI_SETTINGS,
    );

    backing.setItem('colline/games/solitaire/settings', 'not json');
    expect(
      store.readGame('solitaire', 'settings', sanitizeSolitaireSettings),
    ).toEqual(DEFAULT_SOLITAIRE_SETTINGS);

    expect(
      sanitizeGlobalUiSettings({
        version: 99,
        locale: 'fr',
        activeGame: '  ',
        display: { largeCards: 'yes', defaultMaximized: true },
        windowPrefs: {
          solitaire: { maximized: true },
          broken: { maximized: 'yes' },
          __proto__: { maximized: true },
        },
      }),
    ).toEqual({
      version: 1,
      locale: null,
      activeGame: null,
      display: { largeCards: false, defaultMaximized: true },
      windowPrefs: {
        solitaire: { maximized: true },
      },
    });

    expect(
      sanitizeSolitaireSettings({
        options: {
          drawMode: 2,
          scoringMode: 'turbo',
          timed: 'nope',
          statusBar: false,
          outlineDragging: true,
          cumulativeScore: 123,
        },
        backId: 999,
      }),
    ).toEqual({
      version: 1,
      options: {
        drawMode: 3,
        scoringMode: 'standard',
        timed: true,
        statusBar: false,
        outlineDragging: true,
        cumulativeScore: false,
      },
      backId: 60,
    });
  });

  it('handles storage backends that throw SecurityError/QuotaExceededError', () => {
    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
      key() {
        throw new Error('SecurityError');
      },
      length: 3,
    };

    const store = createSettingsStore(throwingStorage);
    expect(store.readGlobal('settings', sanitizeGlobalUiSettings)).toEqual(
      DEFAULT_GLOBAL_UI_SETTINGS,
    );
    expect(store.writeGlobal('settings', DEFAULT_GLOBAL_UI_SETTINGS)).toBe(
      false,
    );
    expect(store.removeGlobal('settings')).toBe(false);
    expect(store.writeGame('solitaire', 'settings', {})).toBe(false);
    expect(store.listGameKeys('solitaire')).toEqual([]);
    expect(() => store.clearGame('solitaire')).not.toThrow();
  });
});
