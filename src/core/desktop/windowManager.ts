import type { GlobalUiSettings, WindowBounds, WindowPref } from '../storage';

export const LANGUAGE_WINDOW_ID = 'language';
export const DISPLAY_WINDOW_ID = 'display';
export const CARD_BUILDER_WINDOW_ID = 'card-builder';

export interface DesktopWindowState {
  readonly id: string;
  readonly open: boolean;
  readonly minimized: boolean;
  readonly maximized: boolean;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface DesktopState {
  readonly windows: Readonly<Record<string, DesktopWindowState>>;
  readonly zOrder: readonly string[];
  readonly focusedId: string | null;
  readonly aboutOpen: boolean;
}

function pushToTop(zOrder: readonly string[], id: string): string[] {
  const next = zOrder.filter((entry) => entry !== id);
  next.push(id);
  return next;
}

function pickTopVisible(
  windows: Readonly<Record<string, DesktopWindowState>>,
  zOrder: readonly string[],
  excludeId?: string,
): string | null {
  for (let i = zOrder.length - 1; i >= 0; i--) {
    const candidateId = zOrder[i];
    if (!candidateId || candidateId === excludeId) {
      continue;
    }
    const candidate = windows[candidateId];
    if (candidate && candidate.open && !candidate.minimized) {
      return candidateId;
    }
  }
  return null;
}

function patchWindow(
  windows: Readonly<Record<string, DesktopWindowState>>,
  id: string,
  patch: Partial<DesktopWindowState>,
): Readonly<Record<string, DesktopWindowState>> {
  const current = windows[id];
  if (!current) {
    return windows;
  }
  return {
    ...windows,
    [id]: {
      ...current,
      ...patch,
    },
  };
}

function buildPrefFields(
  pref: Pick<WindowPref, 'x' | 'y' | 'width' | 'height'> | undefined,
): Partial<Pick<DesktopWindowState, 'x' | 'y' | 'width' | 'height'>> {
  if (!pref) {
    return {};
  }
  return {
    ...(pref.x !== undefined && pref.y !== undefined
      ? { x: Math.round(pref.x), y: Math.round(pref.y) }
      : {}),
    ...(pref.width !== undefined && pref.height !== undefined
      ? { width: Math.round(pref.width), height: Math.round(pref.height) }
      : {}),
  };
}

export function createDesktopState(
  gameIds: readonly string[],
  globalSettings: GlobalUiSettings,
): DesktopState {
  const initialGameId =
    globalSettings.activeGame && gameIds.includes(globalSettings.activeGame)
      ? globalSettings.activeGame
      : (gameIds[0] ?? null);

  const defaultMaximized = globalSettings.display?.defaultMaximized ?? false;
  const windows: Record<string, DesktopWindowState> = {};

  const langPref = globalSettings.windowPrefs[LANGUAGE_WINDOW_ID];
  windows[LANGUAGE_WINDOW_ID] = {
    id: LANGUAGE_WINDOW_ID,
    open: false,
    minimized: false,
    maximized: langPref?.maximized ?? false,
    ...buildPrefFields(langPref),
  };

  const displayPref = globalSettings.windowPrefs[DISPLAY_WINDOW_ID];
  windows[DISPLAY_WINDOW_ID] = {
    id: DISPLAY_WINDOW_ID,
    open: false,
    minimized: false,
    maximized: displayPref?.maximized ?? false,
    ...buildPrefFields(displayPref),
  };

  const cardBuilderPref = globalSettings.windowPrefs[CARD_BUILDER_WINDOW_ID];
  windows[CARD_BUILDER_WINDOW_ID] = {
    id: CARD_BUILDER_WINDOW_ID,
    open: false,
    minimized: false,
    maximized: cardBuilderPref?.maximized ?? false,
    ...buildPrefFields(cardBuilderPref),
  };

  for (const gameId of gameIds) {
    const gamePref = globalSettings.windowPrefs[gameId];
    windows[gameId] = {
      id: gameId,
      open: gameId === initialGameId,
      minimized: false,
      maximized: defaultMaximized ? true : (gamePref?.maximized ?? false),
      ...buildPrefFields(gamePref),
    };
  }

  return {
    windows,
    zOrder: initialGameId ? [initialGameId] : [],
    focusedId: initialGameId,
    aboutOpen: false,
  };
}

export function selectTaskbarWindow(
  state: DesktopState,
  id: string,
): DesktopState {
  const win = state.windows[id];
  if (!win) {
    return state;
  }
  if (!win.open) {
    return reopenWindow(state, id);
  }
  if (win.minimized) {
    return {
      ...state,
      windows: patchWindow(state.windows, id, { minimized: false }),
      zOrder: pushToTop(state.zOrder, id),
      focusedId: id,
    };
  }
  if (state.focusedId === id) {
    return minimizeWindow(state, id);
  }
  return focusWindow(state, id);
}

export function focusWindow(state: DesktopState, id: string): DesktopState {
  const win = state.windows[id];
  if (!win || !win.open || win.minimized) {
    return state;
  }
  const topId = state.zOrder[state.zOrder.length - 1] ?? null;
  if (state.focusedId === id && topId === id) {
    return state;
  }
  return {
    ...state,
    zOrder: pushToTop(state.zOrder, id),
    focusedId: id,
  };
}

export function minimizeWindow(state: DesktopState, id: string): DesktopState {
  const win = state.windows[id];
  if (!win || !win.open || win.minimized) {
    return state;
  }
  const nextWindows = patchWindow(state.windows, id, { minimized: true });
  return {
    ...state,
    windows: nextWindows,
    focusedId:
      state.focusedId === id
        ? pickTopVisible(nextWindows, state.zOrder, id)
        : state.focusedId,
  };
}

export function toggleMaximizeWindow(
  state: DesktopState,
  id: string,
): DesktopState {
  const win = state.windows[id];
  if (!win) {
    return state;
  }
  const nextWindows = patchWindow(state.windows, id, {
    maximized: !win.maximized,
  });
  if (win.open && !win.minimized) {
    return {
      ...state,
      windows: nextWindows,
      zOrder: pushToTop(state.zOrder, id),
      focusedId: id,
    };
  }
  return {
    ...state,
    windows: nextWindows,
  };
}

export function closeWindow(state: DesktopState, id: string): DesktopState {
  const win = state.windows[id];
  if (!win || !win.open) {
    return state;
  }
  const nextWindows = patchWindow(state.windows, id, {
    open: false,
    minimized: false,
  });
  const nextZOrder = state.zOrder.filter((entry) => entry !== id);
  return {
    ...state,
    windows: nextWindows,
    zOrder: nextZOrder,
    focusedId:
      state.focusedId === id
        ? pickTopVisible(nextWindows, nextZOrder)
        : state.focusedId,
  };
}

export function reopenWindow(state: DesktopState, id: string): DesktopState {
  const win = state.windows[id];
  if (!win) {
    return state;
  }
  return {
    ...state,
    windows: patchWindow(state.windows, id, {
      open: true,
      minimized: false,
    }),
    zOrder: pushToTop(state.zOrder, id),
    focusedId: id,
  };
}

export function launchWindow(
  state: DesktopState,
  id: string,
  options?: { readonly defaultMaximized?: boolean },
): DesktopState {
  const win = state.windows[id];
  if (!win) {
    return state;
  }
  const shouldMaximizeOnOpen =
    !win.open &&
    Boolean(options?.defaultMaximized) &&
    id !== LANGUAGE_WINDOW_ID &&
    id !== DISPLAY_WINDOW_ID &&
    id !== CARD_BUILDER_WINDOW_ID;

  return {
    ...state,
    windows: patchWindow(state.windows, id, {
      open: true,
      minimized: false,
      ...(shouldMaximizeOnOpen ? { maximized: true } : {}),
    }),
    zOrder: pushToTop(state.zOrder, id),
    focusedId: id,
  };
}

export function maximizeOpenGameWindows(
  state: DesktopState,
  gameIds: readonly string[],
): DesktopState {
  const gameSet = new Set(gameIds);
  let nextWindows = state.windows;
  let changed = false;

  for (const [id, win] of Object.entries(state.windows)) {
    if (gameSet.has(id) && win.open && !win.maximized) {
      nextWindows = patchWindow(nextWindows, id, { maximized: true });
      changed = true;
    }
  }

  return changed ? { ...state, windows: nextWindows } : state;
}

export function openAboutOverlay(state: DesktopState): DesktopState {
  if (state.aboutOpen) {
    return state;
  }
  return {
    ...state,
    aboutOpen: true,
  };
}

export function toggleAboutOverlay(state: DesktopState): DesktopState {
  return {
    ...state,
    aboutOpen: !state.aboutOpen,
  };
}

export function closeAboutOverlay(state: DesktopState): DesktopState {
  if (!state.aboutOpen) {
    return state;
  }
  return {
    ...state,
    aboutOpen: false,
  };
}

export function getWindowZIndex(
  state: DesktopState,
  id: string,
  base = 10,
): number {
  const idx = state.zOrder.indexOf(id);
  return idx === -1 ? base : base + idx;
}

export function setWindowBounds(
  state: DesktopState,
  id: string,
  bounds: WindowBounds,
): DesktopState {
  const win = state.windows[id];
  if (!win) {
    return state;
  }
  const hasSize = bounds.width !== undefined && bounds.height !== undefined;
  return {
    ...state,
    windows: patchWindow(state.windows, id, {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      ...(hasSize
        ? {
            width: Math.round(bounds.width!),
            height: Math.round(bounds.height!),
          }
        : {}),
    }),
  };
}

export function extractWindowPrefs(
  state: DesktopState,
): Record<string, WindowPref> {
  const prefs: Record<string, WindowPref> = {};
  for (const [id, win] of Object.entries(state.windows)) {
    prefs[id] = {
      maximized: win.maximized,
      ...buildPrefFields(win),
    };
  }
  return prefs;
}
