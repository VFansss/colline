<script lang="ts">
  import { untrack } from 'svelte';
  import '../styles/spider.css';
  import type { Attachment } from 'svelte/attachments';
  import { computeLargeCardLogicalSize } from '../../core/desktop';
  import {
    DEFAULT_SPIDER_BACK_ID,
    SPIDER_BACK_IDS,
    SpiderEngine,
    type SpiderBackId,
    type SpiderDifficulty,
    type SpiderHudSnapshot,
    type SpiderOptions,
  } from '../../core/spider';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { loadCardsDllFromBuffer } from '../../pe';
  import {
    createByorCardAtlas,
    getSharedDefaultCardAtlas,
    type CardAtlas,
  } from '../../renderer/solitaire';
  import {
    SPIDER_MIN_LOGICAL_H,
    SPIDER_MIN_LOGICAL_W,
    SpiderRenderer,
  } from '../../renderer/spider';
  import DeckDialog from '../components/DeckDialog.svelte';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { getActiveLocale } from '../i18n/locale.svelte';
  import SpiderAlertDialog from './SpiderAlertDialog.svelte';
  import SpiderDifficultyDialog from './SpiderDifficultyDialog.svelte';
  import SpiderOptionsDialog from './SpiderOptionsDialog.svelte';
  import SpiderStatsDialog from './SpiderStatsDialog.svelte';
  import SpiderWinDialog from './SpiderWinDialog.svelte';
  import { drawSpiderIcon } from './spiderIcon';
  import {
    hasSavedSpiderGame,
    loadSavedSpiderGame,
    loadSpiderSettings,
    saveSavedSpiderGame,
    saveSpiderSettings,
  } from './spiderStorage';

  type ActiveDialog =
    | 'difficulty'
    | 'stats'
    | 'options'
    | 'deck'
    | 'win'
    | 'empty_col_alert'
    | null;

  interface Props {
    focused: boolean;
    minimized: boolean;
    maximized: boolean;
    largeCards?: boolean;
    bounds?: WindowBounds | undefined;
    zIndex: number;
    aboutOpen: boolean;
    onFocus: () => void;
    onMinimize: () => void;
    onToggleMaximize: () => void;
    onCommitBounds?: (bounds: WindowBounds) => void;
    onClose: () => void;
  }

  let {
    focused,
    minimized,
    maximized,
    largeCards = false,
    bounds,
    zIndex,
    aboutOpen,
    onFocus,
    onMinimize,
    onToggleMaximize,
    onCommitBounds,
    onClose,
  }: Props = $props();

  const initialSettings = loadSpiderSettings();
  const engine = new SpiderEngine(initialSettings, Date.now() | 0);

  let hud = $state<SpiderHudSnapshot>(engine.getHudSnapshot());
  let customAtlas = $state.raw<CardAtlas | null>(null);
  let currentAtlas = $derived<CardAtlas>(
    customAtlas ?? getSharedDefaultCardAtlas(largeCards),
  );
  let selectedBackId = $state<SpiderBackId>(initialSettings.backId);
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isDragOverFile = $state<boolean>(false);
  let notice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);
  let hasSaved = $state<boolean>(hasSavedSpiderGame());

  let windowEl: HTMLDivElement | null = null;
  let renderer: SpiderRenderer | null = null;
  let syncPlayfieldSize: (() => void) | null = null;

  let activeLocale = $derived(getActiveLocale());
  let scoreLabels = $derived.by(() => {
    void activeLocale;
    return {
      score: m.spider_score_label(),
      moves: m.spider_moves_label(),
    };
  });

  function syncLabels(labels: {
    readonly score: string;
    readonly moves: string;
  }): Attachment<HTMLCanvasElement> {
    return () => {
      renderer?.setLabels(labels);
    };
  }

  function persistSettings(snapshot: SpiderHudSnapshot = hud): void {
    saveSpiderSettings({
      version: 1,
      difficulty: snapshot.difficulty,
      options: snapshot.options,
      backId: selectedBackId,
      stats: snapshot.stats,
    });
  }

  function showToast(text: string, isError = false): void {
    notice = { text, isError };
    window.setTimeout(() => {
      if (notice?.text === text) {
        notice = null;
      }
    }, 3600);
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
    minWidth: 480,
    minHeight: 360,
    mobileBreakpoint: 820,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  const mountCanvas: Attachment<HTMLCanvasElement> = (canvasEl) => {
    const r = new SpiderRenderer(
      canvasEl,
      engine,
      {
        onHudChange: (nextHud) => {
          hud = nextHud;
          if (nextHud.won) {
            persistSettings(nextHud);
          }
        },
        onDealBlocked: () => {
          activeDialog = 'empty_col_alert';
        },
        onNoHint: () => {
          showToast(m.spider_no_moves_toast());
        },
        onWinReady: (finalHud) => {
          hud = finalHud;
          persistSettings(finalHud);
          activeDialog = 'win';
        },
      },
      untrack(() => currentAtlas),
      untrack(() => selectedBackId),
      {
        score: m.spider_score_label(),
        moves: m.spider_moves_label(),
      },
    );
    renderer = r;

    const playfield = canvasEl.parentElement;
    const syncSize = () => {
      if (!playfield) return;
      const rect = playfield.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (largeCards) {
        const next = computeLargeCardLogicalSize(
          rect.width,
          rect.height,
          SPIDER_MIN_LOGICAL_W,
          SPIDER_MIN_LOGICAL_H,
        );
        r.resize(next.width, next.height);
        return;
      }
      const scale = Math.max(
        SPIDER_MIN_LOGICAL_W / Math.max(1, rect.width),
        SPIDER_MIN_LOGICAL_H / Math.max(1, rect.height),
        1,
      );
      r.resize(Math.round(rect.width * scale), Math.round(rect.height * scale));
    };
    syncPlayfieldSize = syncSize;

    syncSize();
    const observer = new ResizeObserver(syncSize);
    if (playfield) {
      observer.observe(playfield);
    }

    return () => {
      observer.disconnect();
      if (syncPlayfieldSize === syncSize) {
        syncPlayfieldSize = null;
      }
      r.destroy();
      if (renderer === r) {
        renderer = null;
      }
    };
  };

  const syncDisplayMode: Attachment<HTMLCanvasElement> = () => {
    const atlas = currentAtlas;
    void largeCards;
    renderer?.setAtlas(atlas);
    syncPlayfieldSize?.();
  };

  // Labels stay reactive through syncLabels attachment on canvas

  function nextSeed(): number {
    return (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0;
  }

  function handleNewGame(): void {
    menuOpen = false;
    activeDialog = null;
    renderer?.newGame(nextSeed());
    persistSettings(engine.getHudSnapshot());
  }

  function handleRestartGame(): void {
    menuOpen = false;
    activeDialog = null;
    renderer?.restartGame();
    persistSettings(engine.getHudSnapshot());
  }

  function handleUndo(): void {
    menuOpen = false;
    renderer?.undo();
  }

  function handleDealRow(): void {
    menuOpen = false;
    renderer?.dealRow();
  }

  function handleHint(): void {
    menuOpen = false;
    renderer?.showHint();
  }

  function openDifficulty(): void {
    menuOpen = false;
    activeDialog = 'difficulty';
  }

  function openStats(): void {
    menuOpen = false;
    activeDialog = 'stats';
  }

  function openOptions(): void {
    menuOpen = false;
    activeDialog = 'options';
  }

  function openDeck(): void {
    menuOpen = false;
    byorDialogError = null;
    activeDialog = 'deck';
  }

  function handleSaveGame(): void {
    menuOpen = false;
    if (hud.won) return;
    if (saveSavedSpiderGame(engine.serializeGame())) {
      hasSaved = true;
      showToast(m.spider_saved_toast());
    }
  }

  function handleOpenSavedGame(): void {
    menuOpen = false;
    const saved = loadSavedSpiderGame();
    if (!saved) {
      hasSaved = false;
      showToast(m.spider_no_saved_toast(), true);
      return;
    }
    if (renderer?.loadSavedGame(saved)) {
      persistSettings(engine.getHudSnapshot());
      showToast(m.spider_loaded_toast());
    }
  }

  function handleExit(): void {
    menuOpen = false;
    activeDialog = null;
    if (hud.options.autoSave && !hud.won && hud.moves > 0) {
      saveSavedSpiderGame(engine.serializeGame());
      hasSaved = true;
    } else {
      engine.recordAbandonLossIfActive();
    }
    persistSettings(engine.getHudSnapshot());
    onClose();
  }

  function handleDifficultyConfirm(next: SpiderDifficulty): void {
    activeDialog = null;
    renderer?.setDifficulty(next, nextSeed());
    persistSettings(engine.getHudSnapshot());
  }

  function handleStatsReset(diff: SpiderDifficulty): void {
    renderer?.resetStats(diff);
    persistSettings(engine.getHudSnapshot());
  }

  function handleOptionsConfirm(next: SpiderOptions): void {
    activeDialog = null;
    renderer?.applyOptions(next);
    persistSettings(engine.getHudSnapshot());
  }

  function handleDeckConfirm(backId: number): void {
    const validBack = (SPIDER_BACK_IDS as readonly number[]).includes(backId)
      ? (backId as SpiderBackId)
      : DEFAULT_SPIDER_BACK_ID;
    selectedBackId = validBack;
    renderer?.setBackId(validBack);
    activeDialog = null;
    persistSettings(engine.getHudSnapshot());
  }

  async function handleLoadDllFile(file: File): Promise<void> {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = loadCardsDllFromBuffer(buffer);
      const nextAtlas = createByorCardAtlas(parsed, getSharedDefaultCardAtlas(false));
      customAtlas = nextAtlas;
      renderer?.setAtlas(nextAtlas);
      byorDialogError = null;
      showToast(m.byor_loaded({ backs: String(parsed.backs.size) }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : m.byor_invalid();
      byorDialogError = msg;
      showToast(msg, true);
    }
  }

  function handleResetDefaultAtlas(): void {
    customAtlas = null;
    renderer?.setAtlas(getSharedDefaultCardAtlas(largeCards));
    byorDialogError = null;
    showToast(m.byor_restored());
  }

  function handleWindowPointerDown(e: PointerEvent): void {
    if (!menuOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && !target.closest('.menu-bar')) {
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
        return;
      }
      if (menuOpen) {
        menuOpen = false;
      }
      return;
    }
    if (renderer?.interruptCelebration()) {
      e.preventDefault();
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      handleNewGame();
      return;
    }
    if (e.key === 'F3') {
      e.preventDefault();
      openDifficulty();
      return;
    }
    if (e.key === 'F4') {
      e.preventDefault();
      openStats();
      return;
    }
    if (e.key === 'F5') {
      e.preventDefault();
      openOptions();
      return;
    }
    if (activeDialog) {
      return;
    }

    const lower = e.key.toLowerCase();
    if ((e.ctrlKey && lower === 'z') || (e.altKey && e.key === 'Backspace')) {
      e.preventDefault();
      handleUndo();
      return;
    }
    if (e.ctrlKey && lower === 's') {
      e.preventDefault();
      handleSaveGame();
      return;
    }
    if (e.ctrlKey && lower === 'o') {
      e.preventDefault();
      handleOpenSavedGame();
      return;
    }
    if (
      e.altKey &&
      ((activeLocale === 'it' && lower === 'p') ||
        (activeLocale === 'en' && lower === 'g'))
    ) {
      e.preventDefault();
      menuOpen = !menuOpen;
      return;
    }
    if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      if (lower === 'd') {
        e.preventDefault();
        handleDealRow();
      } else if (lower === 'm') {
        e.preventDefault();
        handleHint();
      }
    }
  }

  function handleDragOver(e: DragEvent): void {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
      isDragOverFile = true;
    }
  }

  function handleDragLeave(e: DragEvent): void {
    const related = e.relatedTarget as Node | null;
    if (!windowEl || !related || !windowEl.contains(related)) {
      isDragOverFile = false;
    }
  }

  async function handleDrop(e: DragEvent): Promise<void> {
    e.preventDefault();
    isDragOverFile = false;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await handleLoadDllFile(file);
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} onpointerdown={handleWindowPointerDown} />

<div
  {@attach attachWindow}
  {@attach attachFrame}
  {@attach syncFrame}
  class={[
    'win2k-window',
    'spider-window',
    { 'is-maximized': maximized, 'is-minimized': minimized },
  ]}
  data-window-id="spider"
  style:z-index={zIndex}
  role="application"
  aria-label={m.spider_title()}
  onpointerdown={onFocus}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawSpiderIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="title-text">{m.spider_title()}</span>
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

  <nav class="menu-bar spider-menu-bar" aria-label={m.menu_aria()}>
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

    <button
      type="button"
      class="menu-root-btn"
      disabled={hud.dealsRemaining === 0 || hud.won}
      onclick={handleDealRow}
    >
      {m.spider_menu_deal_bar()}
    </button>

    {#if menuOpen}
      <div class="menu-dropdown" role="menu">
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={handleNewGame}
        >
          <span>{m.spider_menu_new()}</span>
          <span class="menu-shortcut">F2</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={hud.moves === 0}
          onclick={handleRestartGame}
        >
          <span>{m.spider_menu_restart()}</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={!hud.canUndo}
          onclick={handleUndo}
        >
          <span>{m.menu_undo()}</span>
          <span class="menu-shortcut">Ctrl+Z</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={hud.dealsRemaining === 0 || hud.won}
          onclick={handleDealRow}
        >
          <span>{m.spider_menu_deal_row()}</span>
          <span class="menu-shortcut">D</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={hud.won}
          onclick={handleHint}
        >
          <span>{m.spider_menu_hint()}</span>
          <span class="menu-shortcut">M</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openDifficulty}
        >
          <span>{m.spider_menu_difficulty()}</span>
          <span class="menu-shortcut">F3</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openStats}
        >
          <span>{m.spider_menu_stats()}</span>
          <span class="menu-shortcut">F4</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openOptions}
        >
          <span>{m.spider_menu_options()}</span>
          <span class="menu-shortcut">F5</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openDeck}
        >
          <span>{m.spider_menu_deck()}</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={hud.won}
          onclick={handleSaveGame}
        >
          <span>{m.spider_menu_save()}</span>
          <span class="menu-shortcut">Ctrl+S</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled={!hasSaved}
          onclick={handleOpenSavedGame}
        >
          <span>{m.spider_menu_open()}</span>
          <span class="menu-shortcut">Ctrl+O</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={handleExit}
        >
          <span>{m.menu_exit()}</span>
        </button>
      </div>
    {/if}
  </nav>

  <div class="spider-client-area">
    <div class="spider-playfield-wrap">
      <canvas
        {@attach mountCanvas}
        {@attach syncLabels(scoreLabels)}
        {@attach syncDisplayMode}
        class="spider-canvas"
      ></canvas>

      {#if isDragOverFile}
        <div class="drop-overlay">{m.drop_dll_overlay()}</div>
      {/if}
    </div>
  </div>

  {#if notice}
    <div class={['spider-toast', { 'is-error': notice.isError }]}>
      {notice.text}
    </div>
  {/if}
</div>

{#if !minimized}
  {#if activeDialog === 'difficulty'}
    <SpiderDifficultyDialog
      difficulty={hud.difficulty}
      onConfirm={handleDifficultyConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'stats'}
    <SpiderStatsDialog
      initialTab={hud.difficulty}
      stats={hud.stats}
      onReset={handleStatsReset}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'options'}
    <SpiderOptionsDialog
      options={hud.options}
      onConfirm={handleOptionsConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'deck'}
    <DeckDialog
      atlas={currentAtlas}
      {selectedBackId}
      byorError={byorDialogError}
      onConfirm={handleDeckConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
      onLoadDllFile={handleLoadDllFile}
      onResetDefaultAtlas={handleResetDefaultAtlas}
    />
  {:else if activeDialog === 'empty_col_alert'}
    <SpiderAlertDialog
      message={m.spider_empty_col_msg()}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'win'}
    <SpiderWinDialog
      score={hud.score}
      moves={hud.moves}
      isNewHighScore={hud.isNewHighScore}
      onPlayAgain={handleNewGame}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {/if}
{/if}
