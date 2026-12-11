export type { DesktopState, DesktopWindowState } from './windowManager';
export {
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
  reopenWindow,
  selectTaskbarWindow,
  setWindowBounds,
  toggleAboutOverlay,
  toggleMaximizeWindow,
} from './windowManager';
export type {
  ResizeDirection,
  StageSize,
  WindowRect,
  WindowSizeConstraints,
} from './geometry';
export {
  MIN_VISIBLE_TITLE_Y,
  MIN_VISIBLE_X,
  clampWindowPosition,
  clampWindowRectToStage,
  computeResizedRect,
} from './geometry';
export {
  formatTrayDate,
  formatTrayTime,
  msUntilNextMinute,
} from './clock';
