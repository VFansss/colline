import { describe, expect, it } from 'vitest';
import { DEFAULT_GLOBAL_UI_SETTINGS } from '../../storage';
import {
  LANGUAGE_WINDOW_ID,
  closeAboutOverlay,
  closeWindow,
  createDesktopState,
  extractWindowPrefs,
  focusWindow,
  getWindowZIndex,
  launchWindow,
  minimizeWindow,
  openAboutOverlay,
  selectTaskbarWindow,
  toggleAboutOverlay,
  toggleMaximizeWindow,
} from '../index';

describe('Desktop windowManager', () => {
  it('initializes registered game windows and restores activeGame + maximized prefs', () => {
    const state = createDesktopState(['solitaire', 'minesweeper', 'freecell'], {
      version: 1,
      locale: 'it',
      activeGame: 'minesweeper',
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
});
