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
  toggleAboutOverlay,
  toggleMaximizeWindow,
} from './windowManager';
export {
  formatTrayDate,
  formatTrayTime,
  msUntilNextMinute,
} from './clock';
