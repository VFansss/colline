<script lang="ts">
  import '../styles/minesweeper.css';
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import {
    MinesweeperEngine,
    isNewBestTime,
    recordBestTime,
    resetBestTimes,
    sanitizeMinesweeperSettings,
    type BoardConfig,
    type DifficultyId,
    type MinesweeperHudSnapshot,
    type MinesweeperSettings,
    type PresetDifficulty,
  } from '../../core/minesweeper';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import {
    MinesweeperRenderer,
    type MinesweeperThemeId,
    type TouchActionMode,
  } from '../../renderer/minesweeper';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { getActiveLocale } from '../i18n/locale.svelte';
  import { GLOBAL_SETTINGS_NAME, appSettingsStore } from '../storage';
  import MinesweeperBestTimesDialog from './MinesweeperBestTimesDialog.svelte';
  import MinesweeperCustomDialog from './MinesweeperCustomDialog.svelte';
  import MinesweeperRecordDialog from './MinesweeperRecordDialog.svelte';
  import { drawMinesweeperIcon } from './minesweeperIcon';

  type ActiveDialog = 'custom' | 'bestTimes' | 'record' | null;

  interface PendingRecord {
    readonly difficulty: PresetDifficulty;
    readonly seconds: number;
  }

  interface Props {
    focused: boolean;
    minimized: boolean;
    maximized: boolean;
    bounds?: WindowBounds | undefined;
    zIndex: number;
    aboutOpen: boolean;
    onFocus: () => void;
    onMinimize: () => void;
    onToggleMaximize: () => void;
    onCommitBounds?: (bounds: WindowBounds) => void;
    onClose: () => void;
    gameId?: string;
    theme?: MinesweeperThemeId;
    windowTitle?: string;
    icon?: Attachment<HTMLCanvasElement>;
    styleClass?: string;
    customTitle?: string;
    bestTimesTitle?: string;
    minesLabel?: string;
    canvasAriaLabel?: string;
    touchDigLabel?: string;
    touchFlagLabel?: string;
    touchHint?: string;
  }

  let {
    focused,
    minimized,
    maximized,
    bounds,
    zIndex,
    aboutOpen,
    onFocus,
    onMinimize,
    onToggleMaximize,
    onCommitBounds,
    onClose,
    gameId = 'minesweeper',
    theme = 'mines',
    windowTitle,
    icon = drawMinesweeperIcon,
    styleClass = '',
    customTitle,
    bestTimesTitle,
    minesLabel,
    canvasAriaLabel,
    touchDigLabel,
    touchFlagLabel,
    touchHint,
  }: Props = $props();

  const resolvedGameId = untrack(() => gameId);
  const initialTheme = untrack(() => theme);
  const initialSettings = appSettingsStore.readGame(
    resolvedGameId,
    GLOBAL_SETTINGS_NAME,
    sanitizeMinesweeperSettings,
  );

  const engine = new MinesweeperEngine({
    difficulty: initialSettings.difficulty,
    custom: initialSettings.custom,
    marksEnabled: initialSettings.marksEnabled,
    seed: (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0,
  });

  let settings = $state<MinesweeperSettings>(initialSettings);
  let hud = $state<MinesweeperHudSnapshot>(engine.getHudSnapshot());
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let pendingRecord = $state<PendingRecord | null>(null);
  let touchMode = $state<TouchActionMode>('dig');

  let windowEl: HTMLDivElement | null = null;
  let playfieldEl: HTMLElement | null = null;
  let touchBarEl: HTMLDivElement | null = null;
  let renderer: MinesweeperRenderer | null = null;

  let activeLocale = $derived(getActiveLocale());
  let resolvedTitle = $derived(windowTitle ?? m.mines_app_title());
  let resolvedCanvasAria = $derived(canvasAriaLabel ?? m.mines_canvas_aria());
  let resolvedTouchDig = $derived(touchDigLabel ?? m.mines_touch_dig());
  let resolvedTouchFlag = $derived(touchFlagLabel ?? m.mines_touch_flag());
  let resolvedTouchHint = $derived(touchHint ?? m.mines_touch_hint());
  let timerActive = $derived(
    hud.status === 'playing' &&
      !minimized &&
      !aboutOpen &&
      activeDialog === null,
  );

  function persistSettings(next: MinesweeperSettings): void {
    const clean = sanitizeMinesweeperSettings(next);
    settings = clean;
    appSettingsStore.writeGame(resolvedGameId, GLOBAL_SETTINGS_NAME, clean);
  }

  function nextSeed(): number {
    return (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0;
  }

  function syncCanvasSize(): void {
    if (!renderer || !windowEl) {
      return;
    }
    const stage = windowEl.parentElement;
    if (!stage) {
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) {
      return;
    }
    if (
      windowEl.classList.contains('is-custom-size') &&
      !maximized &&
      stageRect.width > 615 &&
      playfieldEl
    ) {
      const pfRect = playfieldEl.getBoundingClientRect();
      if (pfRect.width <= 0 || pfRect.height <= 0) {
        return;
      }
      const availW = Math.max(64, Math.floor(pfRect.width) - 6);
      const availH = Math.max(64, Math.floor(pfRect.height) - 6);
      renderer.syncDisplaySize(availW, availH, true, true);
      return;
    }
    const touchBarH = touchBarEl ? touchBarEl.offsetHeight : 0;
    const availW = Math.max(120, Math.floor(stageRect.width) - 10);
    const availH = Math.max(120, Math.floor(stageRect.height) - 48 - touchBarH);
    const allowUpscale = maximized || stageRect.width <= 615;
    renderer.syncDisplaySize(availW, availH, allowUpscale, false);
  }

  const attachWindow: Attachment<HTMLDivElement> = (el) => {
    windowEl = el;
    return () => {
      if (windowEl === el) {
        windowEl = null;
      }
    };
  };

  const { attachFrame, syncFrame } = createWindowFrame({
    resizable: true,
    minWidth: 180,
    minHeight: 220,
    mobileBreakpoint: 615,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
    onGeometryApplied: () => syncCanvasSize(),
  });

  const attachTouchBar: Attachment<HTMLDivElement> = (el) => {
    touchBarEl = el;
    return () => {
      if (touchBarEl === el) {
        touchBarEl = null;
      }
    };
  };

  const mountCanvas: Attachment<HTMLCanvasElement> = (canvasEl) => {
    const r = new MinesweeperRenderer(
      canvasEl,
      engine,
      {
        onHudChange: (nextHud) => {
          hud = nextHud;
        },
        onWin: (finalHud) => {
          hud = finalHud;
          if (
            isNewBestTime(
              settings.bestTimes,
              finalHud.difficulty,
              finalHud.elapsedSeconds,
            )
          ) {
            pendingRecord = {
              difficulty: finalHud.difficulty,
              seconds: finalHud.elapsedSeconds,
            };
            activeDialog = 'record';
          }
        },
      },
      {
        themeId: initialTheme,
        colorEnabled: initialSettings.colorEnabled,
      },
    );
    renderer = r;
    playfieldEl = canvasEl.parentElement;
    r.setTouchMode(untrack(() => touchMode));
    syncCanvasSize();

    const stage = windowEl?.parentElement ?? playfieldEl;
    const observer = new ResizeObserver(() => {
      syncCanvasSize();
    });
    if (stage) {
      observer.observe(stage);
    }
    if (playfieldEl && playfieldEl !== stage) {
      observer.observe(playfieldEl);
    }

    return () => {
      observer.disconnect();
      if (playfieldEl === canvasEl.parentElement) {
        playfieldEl = null;
      }
      r.destroy();
      if (renderer === r) {
        renderer = null;
      }
    };
  };

  const syncThemeAttachment: Attachment<HTMLCanvasElement> = () => {
    renderer?.setTheme(theme);
  };

  const syncLayoutAttachment: Attachment<HTMLCanvasElement> = () => {
    if (!minimized) {
      void maximized;
      void bounds;
      void hud.rows;
      void hud.cols;
      syncCanvasSize();
    }
  };

  const attachTimer: Attachment<HTMLDivElement> = () => {
    const id = window.setInterval(() => {
      renderer?.tickSecond();
    }, 1000);
    return () => window.clearInterval(id);
  };

  function handleNewGame(): void {
    menuOpen = false;
    activeDialog = null;
    pendingRecord = null;
    renderer?.newGame(nextSeed());
  }

  function handleSelectPreset(difficulty: DifficultyId): void {
    menuOpen = false;
    activeDialog = null;
    pendingRecord = null;
    const custom = difficulty === 'custom' ? settings.custom : undefined;
    renderer?.setDifficulty(difficulty, custom, nextSeed());
    persistSettings({
      ...settings,
      difficulty,
    });
  }

  function openCustomDialog(): void {
    menuOpen = false;
    activeDialog = 'custom';
  }

  function handleCustomConfirm(config: BoardConfig): void {
    activeDialog = null;
    pendingRecord = null;
    renderer?.setDifficulty('custom', config, nextSeed());
    persistSettings({
      ...settings,
      difficulty: 'custom',
      custom: config,
    });
  }

  function handleToggleMarks(): void {
    menuOpen = false;
    const nextMarks = !settings.marksEnabled;
    renderer?.setMarksEnabled(nextMarks);
    persistSettings({
      ...settings,
      marksEnabled: nextMarks,
    });
  }

  function handleToggleColor(): void {
    menuOpen = false;
    const nextColor = !settings.colorEnabled;
    renderer?.setColorEnabled(nextColor);
    persistSettings({
      ...settings,
      colorEnabled: nextColor,
    });
  }

  function openBestTimes(): void {
    menuOpen = false;
    activeDialog = 'bestTimes';
  }

  function handleResetBestTimes(): void {
    persistSettings({
      ...settings,
      bestTimes: resetBestTimes(),
    });
  }

  function handleRecordSubmit(name: string): void {
    if (!pendingRecord) {
      activeDialog = null;
      return;
    }
    const nextBest = recordBestTime(
      settings.bestTimes,
      pendingRecord.difficulty,
      pendingRecord.seconds,
      name,
    );
    persistSettings({
      ...settings,
      bestTimes: nextBest,
    });
    pendingRecord = null;
    activeDialog = 'bestTimes';
  }

  function handleExit(): void {
    menuOpen = false;
    activeDialog = null;
    pendingRecord = null;
    onClose();
  }

  function selectTouchMode(mode: TouchActionMode): void {
    touchMode = mode;
    renderer?.setTouchMode(mode);
  }

  function handleWindowPointerDown(e: PointerEvent): void {
    if (!menuOpen) {
      return;
    }
    const target = e.target as Node | null;
    const menuBar = windowEl?.querySelector('.menu-bar');
    if (!target || !menuBar?.contains(target)) {
      menuOpen = false;
    }
  }

  function handleKeyDown(e: KeyboardEvent): void {
    if (!focused || minimized || aboutOpen) {
      return;
    }
    if (e.key === 'Escape') {
      if (activeDialog) {
        activeDialog = null;
        pendingRecord = null;
        return;
      }
      if (menuOpen) {
        menuOpen = false;
        return;
      }
      return;
    }
    if (e.key === 'F2' && !activeDialog) {
      e.preventDefault();
      handleNewGame();
      return;
    }
    if (activeDialog) {
      return;
    }
    const lower = e.key.toLowerCase();
    if (
      e.altKey &&
      ((activeLocale === 'it' && lower === 'p') ||
        (activeLocale === 'en' && lower === 'g'))
    ) {
      e.preventDefault();
      menuOpen = !menuOpen;
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} onpointerdown={handleWindowPointerDown} />

<div
  {@attach attachWindow}
  {@attach attachFrame}
  {@attach syncFrame}
  {@attach timerActive && attachTimer}
  class={[
    'win2k-window',
    'minesweeper-window',
    styleClass,
    { 'is-maximized': maximized, 'is-minimized': minimized },
  ]}
  data-window-id={resolvedGameId}
  style:z-index={zIndex}
  role="application"
  aria-label={resolvedTitle}
  onpointerdown={onFocus}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach icon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="title-text">{resolvedTitle}</span>
    </div>

    <div class="title-controls">
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_minimize()}
        onclick={() => {
          menuOpen = false;
          onMinimize();
        }}
      >
        _
      </button>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={maximized ? m.win_restore() : m.win_maximize()}
        onclick={() => {
          menuOpen = false;
          onToggleMaximize();
        }}
      >
        {maximized ? '❐' : '□'}
      </button>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={handleExit}
      >
        ×
      </button>
    </div>
  </header>

  <nav class="menu-bar" aria-label={m.menu_aria()}>
    <button
      type="button"
      class={['menu-root-btn', { 'is-open': menuOpen }]}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      onclick={() => {
        menuOpen = !menuOpen;
      }}
    >
      {m.menu_game()}
    </button>

    {#if menuOpen}
      <div class="menu-dropdown" role="menu">
        <button
          type="button"
          role="menuitem"
          class="menu-item minesweeper-menu-item"
          onclick={handleNewGame}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true"></span>
            <span>{m.mines_menu_new()}</span>
          </span>
          <span class="menu-shortcut">F2</span>
        </button>

        <div class="menu-separator" role="separator"></div>

        <button
          type="button"
          role="menuitemradio"
          aria-checked={hud.difficulty === 'beginner'}
          class="menu-item minesweeper-menu-item"
          onclick={() => handleSelectPreset('beginner')}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {hud.difficulty === 'beginner' ? '✓' : ''}
            </span>
            <span>{m.mines_menu_beginner()}</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitemradio"
          aria-checked={hud.difficulty === 'intermediate'}
          class="menu-item minesweeper-menu-item"
          onclick={() => handleSelectPreset('intermediate')}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {hud.difficulty === 'intermediate' ? '✓' : ''}
            </span>
            <span>{m.mines_menu_intermediate()}</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitemradio"
          aria-checked={hud.difficulty === 'expert'}
          class="menu-item minesweeper-menu-item"
          onclick={() => handleSelectPreset('expert')}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {hud.difficulty === 'expert' ? '✓' : ''}
            </span>
            <span>{m.mines_menu_expert()}</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitemradio"
          aria-checked={hud.difficulty === 'custom'}
          class="menu-item minesweeper-menu-item"
          onclick={openCustomDialog}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {hud.difficulty === 'custom' ? '✓' : ''}
            </span>
            <span>{m.mines_menu_custom()}</span>
          </span>
        </button>

        <div class="menu-separator" role="separator"></div>

        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={settings.marksEnabled}
          class="menu-item minesweeper-menu-item"
          onclick={handleToggleMarks}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {settings.marksEnabled ? '✓' : ''}
            </span>
            <span>{m.mines_menu_marks()}</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={settings.colorEnabled}
          class="menu-item minesweeper-menu-item"
          onclick={handleToggleColor}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true">
              {settings.colorEnabled ? '✓' : ''}
            </span>
            <span>{m.mines_menu_color()}</span>
          </span>
        </button>

        <div class="menu-separator" role="separator"></div>

        <button
          type="button"
          role="menuitem"
          class="menu-item minesweeper-menu-item"
          onclick={openBestTimes}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true"></span>
            <span>{m.mines_menu_best_times()}</span>
          </span>
        </button>

        <div class="menu-separator" role="separator"></div>

        <button
          type="button"
          role="menuitem"
          class="menu-item minesweeper-menu-item"
          onclick={handleExit}
        >
          <span class="minesweeper-menu-label">
            <span class="minesweeper-menu-check" aria-hidden="true"></span>
            <span>{m.menu_exit()}</span>
          </span>
        </button>
      </div>
    {/if}
  </nav>

  <div class="minesweeper-client-area">
    <div class="minesweeper-playfield">
      <canvas
        {@attach mountCanvas}
        {@attach syncThemeAttachment}
        {@attach syncLayoutAttachment}
        class="minesweeper-canvas"
        aria-label={resolvedCanvasAria}
      ></canvas>
    </div>

    <div {@attach attachTouchBar} class="minesweeper-touch-bar">
      <div class="minesweeper-touch-group">
        <button
          type="button"
          data-mines-touch-mode="dig"
          class={['minesweeper-touch-btn', { 'is-active': touchMode === 'dig' }]}
          aria-pressed={touchMode === 'dig'}
          onclick={() => selectTouchMode('dig')}
        >
          {resolvedTouchDig}
        </button>
        <button
          type="button"
          data-mines-touch-mode="flag"
          class={['minesweeper-touch-btn', { 'is-active': touchMode === 'flag' }]}
          aria-pressed={touchMode === 'flag'}
          onclick={() => selectTouchMode('flag')}
        >
          {resolvedTouchFlag}
        </button>
      </div>
      <span class="minesweeper-touch-hint">{resolvedTouchHint}</span>
    </div>
  </div>
</div>

{#if !minimized}
  {#if activeDialog === 'custom'}
    <MinesweeperCustomDialog
      rows={hud.rows}
      cols={hud.cols}
      mines={hud.mineCount}
      title={customTitle}
      {minesLabel}
      onConfirm={handleCustomConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'bestTimes'}
    <MinesweeperBestTimesDialog
      bestTimes={settings.bestTimes}
      title={bestTimesTitle}
      onReset={handleResetBestTimes}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'record' && pendingRecord}
    <MinesweeperRecordDialog
      difficulty={pendingRecord.difficulty}
      initialName={settings.bestTimes[pendingRecord.difficulty].name}
      onSubmit={handleRecordSubmit}
      onCancel={() => {
        pendingRecord = null;
        activeDialog = null;
      }}
    />
  {/if}
{/if}
