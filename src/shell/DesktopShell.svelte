<script lang="ts">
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
    toggleMaximizeWindow,
    type DesktopState,
    type DesktopWindowState,
  } from '../core/desktop';
  import type { DisplaySettings, WindowBounds } from '../core/storage';
  import { m } from '../paraglide/messages';
  import AboutApp from './components/AboutApp.svelte';
  import CardBuilderApp from './components/CardBuilderApp.svelte';
  import DisplayApp from './components/DisplayApp.svelte';
  import LanguageApp from './components/LanguageApp.svelte';
  import StartMenu from './components/StartMenu.svelte';
  import Taskbar, { type TaskbarGameItem } from './components/Taskbar.svelte';
  import { GAME_IDS, GAME_REGISTRY, type GameId } from './desktop/registry';
  import { drawFlowerfieldIcon } from './games/flowerfieldIcon';
  import FreecellWindow from './games/FreecellWindow.svelte';
  import HeartsWindow from './games/HeartsWindow.svelte';
  import MinesweeperWindow from './games/MinesweeperWindow.svelte';
  import SolitaireWindow from './games/SolitaireWindow.svelte';
  import SpiderWindow from './games/SpiderWindow.svelte';
  import {
    isDocumentFullscreen,
    isFullscreenSupported,
    subscribeFullscreenChange,
    toggleDocumentFullscreen,
  } from './fullscreen';
  import { getActiveLocale } from './i18n/locale.svelte';
  import { loadGlobalUiSettings, updateGlobalUiSettings } from './storage';

  const initialGlobal = loadGlobalUiSettings();
  const fullscreenSupported = isFullscreenSupported();

  let desktop = $state<DesktopState>(
    createDesktopState(GAME_IDS, initialGlobal),
  );
  let displaySettings = $state<DisplaySettings>(initialGlobal.display);
  let startMenuOpen = $state<boolean>(false);
  let isFullscreen = $state<boolean>(isDocumentFullscreen());

  $effect(() => {
    isFullscreen = isDocumentFullscreen();
    return subscribeFullscreenChange((active) => {
      isFullscreen = active;
    });
  });

  let activeLocale = $derived(getActiveLocale());
  let solitaireWin = $derived(desktop.windows.solitaire);
  let minesweeperWin = $derived(desktop.windows.minesweeper);
  let flowerfieldWin = $derived(desktop.windows.flowerfield);
  let freecellWin = $derived(desktop.windows.freecell);
  let heartsWin = $derived(desktop.windows.hearts);
  let spiderWin = $derived(desktop.windows.spider);
  let langWin = $derived(desktop.windows[LANGUAGE_WINDOW_ID]);
  let displayWin = $derived(desktop.windows[DISPLAY_WINDOW_ID]);
  let cardBuilderWin = $derived(desktop.windows[CARD_BUILDER_WINDOW_ID]);

  let taskbarGames = $derived<TaskbarGameItem[]>(
    GAME_REGISTRY.map((def) => {
      const win = desktop.windows[def.id];
      return {
        id: def.id,
        title: def.getTitle(),
        icon: def.icon,
        open: win?.open ?? false,
        minimized: win?.minimized ?? false,
        focused: desktop.focusedId === def.id,
      };
    }),
  );

  function getWindowBounds(
    win: DesktopWindowState | undefined,
  ): WindowBounds | undefined {
    if (!win || win.x === undefined || win.y === undefined) {
      return undefined;
    }
    return {
      x: win.x,
      y: win.y,
      ...(win.width !== undefined && win.height !== undefined
        ? { width: win.width, height: win.height }
        : {}),
    };
  }

  function handleCommitWindowBounds(id: string, bounds: WindowBounds): void {
    desktop = setWindowBounds(desktop, id, bounds);
    persistDesktopPrefs(desktop);
  }

  function persistDesktopPrefs(next: DesktopState): void {
    const activeGame =
      next.focusedId &&
      (GAME_IDS as readonly string[]).includes(next.focusedId)
        ? next.focusedId
        : undefined;
    updateGlobalUiSettings({
      ...(activeGame ? { activeGame } : {}),
      windowPrefs: extractWindowPrefs(next),
    });
  }

  function handleToggleStartMenu(): void {
    startMenuOpen = !startMenuOpen;
  }

  function handleLaunchGameFromMenu(id: GameId): void {
    startMenuOpen = false;
    desktop = launchWindow(desktop, id, {
      defaultMaximized: displaySettings.defaultMaximized,
    });
    persistDesktopPrefs(desktop);
  }

  function handleLaunchDisplayFromMenu(): void {
    startMenuOpen = false;
    desktop = launchWindow(desktop, DISPLAY_WINDOW_ID);
  }

  function handleLaunchCardBuilderFromMenu(): void {
    startMenuOpen = false;
    desktop = launchWindow(desktop, CARD_BUILDER_WINDOW_ID);
  }

  function handleLaunchLanguageFromMenu(): void {
    startMenuOpen = false;
    desktop = launchWindow(desktop, LANGUAGE_WINDOW_ID);
  }

  function handleOpenInfoFromMenu(): void {
    startMenuOpen = false;
    desktop = openAboutOverlay(desktop);
  }

  function handleToggleFullscreenFromMenu(): void {
    const pending = toggleDocumentFullscreen();
    startMenuOpen = false;
    void pending.then((active) => {
      isFullscreen = active;
    });
  }

  function handleApplyDisplaySettings(next: DisplaySettings): void {
    const enablingDefaultMax =
      next.defaultMaximized && !displaySettings.defaultMaximized;
    displaySettings = { ...next };
    if (enablingDefaultMax) {
      desktop = maximizeOpenGameWindows(desktop, GAME_IDS);
    }
    updateGlobalUiSettings({
      display: displaySettings,
      windowPrefs: extractWindowPrefs(desktop),
    });
  }

  function handleSelectGameTask(id: GameId): void {
    startMenuOpen = false;
    desktop = selectTaskbarWindow(desktop, id);
    persistDesktopPrefs(desktop);
  }

  function handleSelectDisplayTask(): void {
    startMenuOpen = false;
    desktop = selectTaskbarWindow(desktop, DISPLAY_WINDOW_ID);
  }

  function handleSelectCardBuilderTask(): void {
    startMenuOpen = false;
    desktop = selectTaskbarWindow(desktop, CARD_BUILDER_WINDOW_ID);
  }

  function handleSelectLanguageTask(): void {
    startMenuOpen = false;
    desktop = selectTaskbarWindow(desktop, LANGUAGE_WINDOW_ID);
  }

  function handleDesktopPointerDown(e: PointerEvent): void {
    if (!startMenuOpen) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('.start-menu-popup') || target.closest('.start-btn'))
    ) {
      return;
    }
    startMenuOpen = false;
  }

  function handleGlobalKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented) {
      return;
    }
    if (desktop.aboutOpen) {
      desktop = closeAboutOverlay(desktop);
      return;
    }
    if (startMenuOpen) {
      startMenuOpen = false;
      return;
    }
    const curLang = desktop.windows[LANGUAGE_WINDOW_ID];
    if (
      curLang &&
      curLang.open &&
      !curLang.minimized &&
      desktop.focusedId === LANGUAGE_WINDOW_ID
    ) {
      desktop = closeWindow(desktop, LANGUAGE_WINDOW_ID);
      return;
    }
    const curDisplay = desktop.windows[DISPLAY_WINDOW_ID];
    if (
      curDisplay &&
      curDisplay.open &&
      !curDisplay.minimized &&
      desktop.focusedId === DISPLAY_WINDOW_ID
    ) {
      desktop = closeWindow(desktop, DISPLAY_WINDOW_ID);
      return;
    }
    const curCardBuilder = desktop.windows[CARD_BUILDER_WINDOW_ID];
    if (
      curCardBuilder &&
      curCardBuilder.open &&
      !curCardBuilder.minimized &&
      desktop.focusedId === CARD_BUILDER_WINDOW_ID
    ) {
      desktop = closeWindow(desktop, CARD_BUILDER_WINDOW_ID);
    }
  }
</script>

<svelte:window
  onkeydown={handleGlobalKeyDown}
  onpointerdown={handleDesktopPointerDown}
/>

<div class={['desktop-viewport', { 'is-large-cards': displaySettings.largeCards }]}>
  <div class="desktop-stage">
    {#if solitaireWin?.open}
      <SolitaireWindow
        focused={desktop.focusedId === 'solitaire'}
        minimized={solitaireWin.minimized}
        maximized={solitaireWin.maximized}
        largeCards={displaySettings.largeCards}
        bounds={getWindowBounds(solitaireWin)}
        zIndex={getWindowZIndex(desktop, 'solitaire')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'solitaire');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'solitaire');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'solitaire');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('solitaire', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'solitaire');
        }}
      />
    {/if}

    {#if minesweeperWin?.open}
      <MinesweeperWindow
        focused={desktop.focusedId === 'minesweeper'}
        minimized={minesweeperWin.minimized}
        maximized={minesweeperWin.maximized}
        bounds={getWindowBounds(minesweeperWin)}
        zIndex={getWindowZIndex(desktop, 'minesweeper')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'minesweeper');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'minesweeper');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'minesweeper');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('minesweeper', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'minesweeper');
        }}
      />
    {/if}

    {#if flowerfieldWin?.open}
      <MinesweeperWindow
        gameId="flowerfield"
        theme="flowers"
        windowTitle={m.flower_app_title()}
        icon={drawFlowerfieldIcon}
        styleClass="flowerfield-window"
        customTitle={m.flower_custom_title()}
        minesLabel={m.flower_custom_flowers()}
        bestTimesTitle={m.flower_best_times_title()}
        canvasAriaLabel={m.flower_canvas_aria()}
        touchDigLabel={m.flower_touch_reveal()}
        focused={desktop.focusedId === 'flowerfield'}
        minimized={flowerfieldWin.minimized}
        maximized={flowerfieldWin.maximized}
        bounds={getWindowBounds(flowerfieldWin)}
        zIndex={getWindowZIndex(desktop, 'flowerfield')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'flowerfield');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'flowerfield');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'flowerfield');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('flowerfield', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'flowerfield');
        }}
      />
    {/if}

    {#if freecellWin?.open}
      <FreecellWindow
        focused={desktop.focusedId === 'freecell'}
        minimized={freecellWin.minimized}
        maximized={freecellWin.maximized}
        largeCards={displaySettings.largeCards}
        bounds={getWindowBounds(freecellWin)}
        zIndex={getWindowZIndex(desktop, 'freecell')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'freecell');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'freecell');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'freecell');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('freecell', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'freecell');
        }}
      />
    {/if}

    {#if heartsWin?.open}
      <HeartsWindow
        focused={desktop.focusedId === 'hearts'}
        minimized={heartsWin.minimized}
        maximized={heartsWin.maximized}
        largeCards={displaySettings.largeCards}
        bounds={getWindowBounds(heartsWin)}
        zIndex={getWindowZIndex(desktop, 'hearts')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'hearts');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'hearts');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'hearts');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('hearts', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'hearts');
        }}
      />
    {/if}

    {#if spiderWin?.open}
      <SpiderWindow
        focused={desktop.focusedId === 'spider'}
        minimized={spiderWin.minimized}
        maximized={spiderWin.maximized}
        largeCards={displaySettings.largeCards}
        bounds={getWindowBounds(spiderWin)}
        zIndex={getWindowZIndex(desktop, 'spider')}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, 'spider');
          persistDesktopPrefs(desktop);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, 'spider');
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, 'spider');
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds('spider', b)}
        onClose={() => {
          desktop = closeWindow(desktop, 'spider');
        }}
      />
    {/if}

    {#if displayWin?.open && !displayWin.minimized}
      <DisplayApp
        focused={desktop.focusedId === DISPLAY_WINDOW_ID}
        bounds={getWindowBounds(displayWin)}
        zIndex={getWindowZIndex(desktop, DISPLAY_WINDOW_ID)}
        settings={displaySettings}
        {isFullscreen}
        {fullscreenSupported}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, DISPLAY_WINDOW_ID);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, DISPLAY_WINDOW_ID);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds(DISPLAY_WINDOW_ID, b)}
        onApply={handleApplyDisplaySettings}
        onToggleFullscreen={() => {
          void toggleDocumentFullscreen().then((active) => {
            isFullscreen = active;
          });
        }}
        onClose={() => {
          desktop = closeWindow(desktop, DISPLAY_WINDOW_ID);
        }}
      />
    {/if}

    {#if cardBuilderWin?.open}
      <CardBuilderApp
        focused={desktop.focusedId === CARD_BUILDER_WINDOW_ID}
        minimized={cardBuilderWin.minimized}
        maximized={cardBuilderWin.maximized}
        bounds={getWindowBounds(cardBuilderWin)}
        zIndex={getWindowZIndex(desktop, CARD_BUILDER_WINDOW_ID)}
        aboutOpen={desktop.aboutOpen}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, CARD_BUILDER_WINDOW_ID);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, CARD_BUILDER_WINDOW_ID);
        }}
        onToggleMaximize={() => {
          desktop = toggleMaximizeWindow(desktop, CARD_BUILDER_WINDOW_ID);
          persistDesktopPrefs(desktop);
        }}
        onCommitBounds={(b) =>
          handleCommitWindowBounds(CARD_BUILDER_WINDOW_ID, b)}
        onClose={() => {
          desktop = closeWindow(desktop, CARD_BUILDER_WINDOW_ID);
        }}
      />
    {/if}

    {#if langWin?.open && !langWin.minimized}
      <LanguageApp
        focused={desktop.focusedId === LANGUAGE_WINDOW_ID}
        bounds={getWindowBounds(langWin)}
        zIndex={getWindowZIndex(desktop, LANGUAGE_WINDOW_ID)}
        onFocus={() => {
          startMenuOpen = false;
          desktop = focusWindow(desktop, LANGUAGE_WINDOW_ID);
        }}
        onMinimize={() => {
          desktop = minimizeWindow(desktop, LANGUAGE_WINDOW_ID);
        }}
        onCommitBounds={(b) => handleCommitWindowBounds(LANGUAGE_WINDOW_ID, b)}
        onClose={() => {
          desktop = closeWindow(desktop, LANGUAGE_WINDOW_ID);
        }}
      />
    {/if}
  </div>

  {#if desktop.aboutOpen}
    <AboutApp
      onClose={() => {
        desktop = closeAboutOverlay(desktop);
      }}
    />
  {/if}

  {#if startMenuOpen}
    <StartMenu
      games={taskbarGames}
      {isFullscreen}
      {fullscreenSupported}
      onLaunchGame={handleLaunchGameFromMenu}
      onLaunchDisplay={handleLaunchDisplayFromMenu}
      onLaunchCardBuilder={handleLaunchCardBuilderFromMenu}
      onToggleFullscreen={handleToggleFullscreenFromMenu}
      onLaunchLanguage={handleLaunchLanguageFromMenu}
      onOpenInfo={handleOpenInfoFromMenu}
    />
  {/if}

  <Taskbar
    {startMenuOpen}
    displayOpen={displayWin?.open ?? false}
    displayMinimized={displayWin?.minimized ?? false}
    displayFocused={desktop.focusedId === DISPLAY_WINDOW_ID}
    cardBuilderOpen={cardBuilderWin?.open ?? false}
    cardBuilderMinimized={cardBuilderWin?.minimized ?? false}
    cardBuilderFocused={desktop.focusedId === CARD_BUILDER_WINDOW_ID}
    languageOpen={langWin?.open ?? false}
    languageMinimized={langWin?.minimized ?? false}
    languageFocused={desktop.focusedId === LANGUAGE_WINDOW_ID}
    games={taskbarGames}
    {activeLocale}
    onToggleStartMenu={handleToggleStartMenu}
    onSelectDisplay={handleSelectDisplayTask}
    onSelectCardBuilder={handleSelectCardBuilderTask}
    onSelectLanguage={handleSelectLanguageTask}
    onSelectGame={handleSelectGameTask}
  />
</div>
