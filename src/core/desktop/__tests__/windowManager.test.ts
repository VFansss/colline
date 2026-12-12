import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_GLOBAL_UI_SETTINGS,
} from '../../storage';
import {
  CARD_BUILDER_WINDOW_ID,
  DISPLAY_WINDOW_ID,
  LANGUAGE_WINDOW_ID,
  closeAboutOverlay,
  closeWindow,
  createDesktopState,
  extractWindowPrefs,
  focusWindow,
  getWindowZIndex,
  launchWindow,
  maximizeOpenGameWindows,
  minimizeWindow,
  openAboutOverlay,
  selectTaskbarWindow,
  setWindowBounds,
  toggleAboutOverlay,
  toggleMaximizeWindow,
} from '../index';

describe('Desktop windowManager', () => {
  it('initializes registered game windows and restores activeGame + maximized prefs', () => {
    const state = createDesktopState(['solitaire', 'minesweeper', 'freecell'], {
      version: 1,
      locale: 'it',
      activeGame: 'minesweeper',
      display: DEFAULT_DISPLAY_SETTINGS,
      windowPrefs: {
        solitaire: { maximized: true },
        minesweeper: { maximized: true },
      },
    });

    expect(state.focusedId).toBe('minesweeper');
    expect(state.zOrder).toEqual(['minesweeper']);
    expect(state.windows.minesweeper).toEqual({
      id: 'minesweeper',
      open: true,
      minimized: false,
      maximized: true,
    });
    expect(state.windows.solitaire).toEqual({
      id: 'solitaire',
      open: false,
      minimized: false,
      maximized: true,
    });
    expect(state.windows.freecell?.open).toBe(false);
    expect(state.windows[LANGUAGE_WINDOW_ID]?.open).toBe(false);
    expect(state.windows[DISPLAY_WINDOW_ID]?.open).toBe(false);
    expect(state.windows[CARD_BUILDER_WINDOW_ID]?.open).toBe(false);
  });

  it('reopens closed games when clicked in the taskbar and updates zOrder', () => {
    let state = createDesktopState(
      ['solitaire', 'minesweeper'],
      DEFAULT_GLOBAL_UI_SETTINGS,
    );
    expect(state.focusedId).toBe('solitaire');

    // Close Solitaire -> no active windows left
    state = closeWindow(state, 'solitaire');
    expect(state.windows.solitaire?.open).toBe(false);
    expect(state.focusedId).toBeNull();
    expect(state.zOrder).toEqual([]);

    // Reopen Solitaire from taskbar
    state = selectTaskbarWindow(state, 'solitaire');
    expect(state.windows.solitaire?.open).toBe(true);
    expect(state.windows.solitaire?.minimized).toBe(false);
    expect(state.focusedId).toBe('solitaire');

    // Launch a second closed game from taskbar -> moves on top of Solitaire
    state = selectTaskbarWindow(state, 'minesweeper');
    expect(state.windows.minesweeper?.open).toBe(true);
    expect(state.focusedId).toBe('minesweeper');
    expect(state.zOrder).toEqual(['solitaire', 'minesweeper']);
    expect(getWindowZIndex(state, 'minesweeper')).toBeGreaterThan(
      getWindowZIndex(state, 'solitaire'),
    );
  });

  it('switches focus, minimizes, restores, and tracks z-index with Language window', () => {
    let state = createDesktopState(['solitaire'], DEFAULT_GLOBAL_UI_SETTINGS);

    // Open Language window from taskbar -> becomes focused and sits above Solitaire
    state = selectTaskbarWindow(state, LANGUAGE_WINDOW_ID);
    expect(state.windows[LANGUAGE_WINDOW_ID]?.open).toBe(true);
    expect(state.focusedId).toBe(LANGUAGE_WINDOW_ID);
    expect(state.zOrder).toEqual(['solitaire', LANGUAGE_WINDOW_ID]);
    expect(getWindowZIndex(state, LANGUAGE_WINDOW_ID)).toBeGreaterThan(
      getWindowZIndex(state, 'solitaire'),
    );

    // Click Solitaire window -> raises Solitaire above Language
    state = focusWindow(state, 'solitaire');
    expect(state.focusedId).toBe('solitaire');
    expect(state.zOrder).toEqual([LANGUAGE_WINDOW_ID, 'solitaire']);
    expect(getWindowZIndex(state, 'solitaire')).toBeGreaterThan(
      getWindowZIndex(state, LANGUAGE_WINDOW_ID),
    );

    // Clicking already-focused Solitaire in taskbar minimizes it and focuses Language
    state = selectTaskbarWindow(state, 'solitaire');
    expect(state.windows.solitaire?.minimized).toBe(true);
    expect(state.focusedId).toBe(LANGUAGE_WINDOW_ID);

    // Clicking minimized Solitaire in taskbar restores and focuses it again
    state = selectTaskbarWindow(state, 'solitaire');
    expect(state.windows.solitaire?.minimized).toBe(false);
    expect(state.focusedId).toBe('solitaire');

    // Minimize both explicitly
    state = minimizeWindow(state, 'solitaire');
    state = minimizeWindow(state, LANGUAGE_WINDOW_ID);
    expect(state.focusedId).toBeNull();
  });

  it('toggles maximize prefs, exports them, and manages About overlay', () => {
    let state = createDesktopState(['solitaire'], DEFAULT_GLOBAL_UI_SETTINGS);
    state = toggleMaximizeWindow(state, 'solitaire');
    expect(state.windows.solitaire?.maximized).toBe(true);
    expect(extractWindowPrefs(state)).toEqual({
      language: { maximized: false },
      display: { maximized: false },
      'card-builder': { maximized: false },
      solitaire: { maximized: true },
    });

    state = openAboutOverlay(state);
    expect(state.aboutOpen).toBe(true);
    state = openAboutOverlay(state);
    expect(state.aboutOpen).toBe(true);
    state = closeAboutOverlay(state);
    expect(state.aboutOpen).toBe(false);
    state = toggleAboutOverlay(state);
    expect(state.aboutOpen).toBe(true);
    state = closeAboutOverlay(state);
    expect(state.aboutOpen).toBe(false);
  });

  it('launchWindow opens closed, un-minimizes, and focuses without minimizing an already-focused window', () => {
    let state = createDesktopState(
      ['solitaire', 'minesweeper'],
      DEFAULT_GLOBAL_UI_SETTINGS,
    );

    // Closed game launches open and focused
    state = launchWindow(state, 'minesweeper');
    expect(state.windows.minesweeper?.open).toBe(true);
    expect(state.windows.minesweeper?.minimized).toBe(false);
    expect(state.focusedId).toBe('minesweeper');

    // Calling launchWindow on an already-focused window keeps it open and focused (unlike taskbar toggle)
    state = launchWindow(state, 'minesweeper');
    expect(state.windows.minesweeper?.open).toBe(true);
    expect(state.windows.minesweeper?.minimized).toBe(false);
    expect(state.focusedId).toBe('minesweeper');

    // Minimized window is restored and brought to top of zOrder
    state = minimizeWindow(state, 'minesweeper');
    expect(state.windows.minesweeper?.minimized).toBe(true);
    expect(state.focusedId).toBe('solitaire');

    state = launchWindow(state, 'minesweeper');
    expect(state.windows.minesweeper?.minimized).toBe(false);
    expect(state.focusedId).toBe('minesweeper');
    expect(getWindowZIndex(state, 'minesweeper')).toBeGreaterThan(
      getWindowZIndex(state, 'solitaire'),
    );
  });

  it('sets, restores, and preserves window bounds across maximize, minimize, and close/reopen', () => {
    let state = createDesktopState(['solitaire', 'minesweeper'], {
      version: 1,
      locale: 'it',
      activeGame: 'solitaire',
      display: DEFAULT_DISPLAY_SETTINGS,
      windowPrefs: {
        solitaire: { maximized: false, x: 42, y: 18, width: 640, height: 460 },
        language: { maximized: false, x: 300, y: 140 },
      },
    });

    expect(state.windows.solitaire).toMatchObject({
      x: 42,
      y: 18,
      width: 640,
      height: 460,
    });
    expect(state.windows.language).toMatchObject({
      x: 300,
      y: 140,
    });

    state = setWindowBounds(state, 'minesweeper', {
      x: 520.6,
      y: 35.4,
      width: 320.2,
      height: 360.8,
    });
    expect(state.windows.minesweeper).toMatchObject({
      x: 521,
      y: 35,
      width: 320,
      height: 361,
    });

    // Moving without passing width/height preserves existing custom dimensions
    state = setWindowBounds(state, 'solitaire', { x: 80, y: 24 });
    expect(state.windows.solitaire).toMatchObject({
      x: 80,
      y: 24,
      width: 640,
      height: 460,
    });

    state = toggleMaximizeWindow(state, 'solitaire');
    state = minimizeWindow(state, 'solitaire');
    state = closeWindow(state, 'solitaire');
    state = launchWindow(state, 'solitaire');

    expect(extractWindowPrefs(state)).toEqual({
      language: { maximized: false, x: 300, y: 140 },
      display: { maximized: false },
      'card-builder': { maximized: false },
      solitaire: { maximized: true, x: 80, y: 24, width: 640, height: 460 },
      minesweeper: {
        maximized: false,
        x: 521,
        y: 35,
        width: 320,
        height: 361,
      },
    });
  });

  it('registers Display window, applies defaultMaximized on startup/launch, and maximizes open games', () => {
    const startMax = createDesktopState(['solitaire', 'hearts'], {
      version: 1,
      locale: 'it',
      activeGame: 'solitaire',
      display: { largeCards: false, defaultMaximized: true },
      windowPrefs: {
        solitaire: { maximized: false },
        hearts: { maximized: false },
      },
    });
    expect(startMax.windows.solitaire?.maximized).toBe(true);
    expect(startMax.windows.hearts?.maximized).toBe(true);
    expect(startMax.windows[DISPLAY_WINDOW_ID]?.maximized).toBe(false);

    // Launching closed game with defaultMaximized maximizes it, while Display stays un-maximized
    let state = createDesktopState(
      ['solitaire', 'hearts', 'spider'],
      DEFAULT_GLOBAL_UI_SETTINGS,
    );
    state = launchWindow(state, 'hearts', { defaultMaximized: true });
    expect(state.windows.hearts?.maximized).toBe(true);
    state = launchWindow(state, DISPLAY_WINDOW_ID, { defaultMaximized: true });
    expect(state.windows[DISPLAY_WINDOW_ID]?.open).toBe(true);
    expect(state.windows[DISPLAY_WINDOW_ID]?.maximized).toBe(false);
    state = launchWindow(state, CARD_BUILDER_WINDOW_ID, { defaultMaximized: true });
    expect(state.windows[CARD_BUILDER_WINDOW_ID]?.open).toBe(true);
    expect(state.windows[CARD_BUILDER_WINDOW_ID]?.maximized).toBe(false);

    // If an already-open game was restored un-maximized during session, launching again preserves its restore state
    state = toggleMaximizeWindow(state, 'hearts');
    expect(state.windows.hearts?.maximized).toBe(false);
    state = launchWindow(state, 'hearts', { defaultMaximized: true });
    expect(state.windows.hearts?.maximized).toBe(false);

    // maximizeOpenGameWindows maximizes currently open games only (not closed spider, not display)
    state = maximizeOpenGameWindows(state, ['solitaire', 'hearts', 'spider']);
    expect(state.windows.solitaire?.maximized).toBe(true);
    expect(state.windows.hearts?.maximized).toBe(true);
    expect(state.windows.spider?.maximized).toBe(false);
    expect(state.windows[DISPLAY_WINDOW_ID]?.maximized).toBe(false);
  });
});
