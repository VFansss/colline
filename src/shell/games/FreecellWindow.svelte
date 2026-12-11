<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { computeLargeCardLogicalSize } from '../../core/desktop';
  import {
    DEFAULT_SESSION_STATS,
    FreecellEngine,
    clearAllStats,
    pickRandomGameNumber,
    recordLoss,
    recordWin,
    type CascadeIndex,
    type FreecellOptions,
    type FreecellStats,
    type HudSnapshot,
    type SessionStats,
  } from '../../core/freecell';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { loadCardsDllFromBuffer } from '../../pe';
  import {
    FREECELL_DEFAULT_H,
    FREECELL_DEFAULT_W,
    FreecellRenderer,
  } from '../../renderer/freecell';
  import {
    createByorCardAtlas,
    getSharedDefaultCardAtlas,
    type CardAtlas,
  } from '../../renderer/solitaire';
  import { createWindowFrame } from '../desktop/windowFrame';
  import '../styles/freecell.css';
  import ByorCardsDialog from './freecell/ByorCardsDialog.svelte';
  import FreecellEndDialog from './freecell/FreecellEndDialog.svelte';
  import FreecellMessageDialog from './freecell/FreecellMessageDialog.svelte';
  import FreecellOptionsDialog from './freecell/FreecellOptionsDialog.svelte';
  import MoveColumnDialog from './freecell/MoveColumnDialog.svelte';
  import SelectGameDialog from './freecell/SelectGameDialog.svelte';
  import StatsDialog from './freecell/StatsDialog.svelte';
  import { drawFreecellIcon } from './freecellIcon';
  import {
    loadFreecellSettings,
    saveFreecellSettings,
  } from './freecellStorage';

  type PendingAction = 'new' | 'select' | 'restart';

  type ActiveDialog =
    | { kind: 'select'; suggested: number }
    | { kind: 'stats' }
    | { kind: 'options' }
    | { kind: 'byor' }
    | {
        kind: 'moveColumn';
        fromCol: CascadeIndex;
        toCol: CascadeIndex;
        maxStackCount: number;
      }
    | {
        kind: 'message';
        title: string;
        message: string;
        mode: 'info' | 'confirm';
        pendingAction?: PendingAction;
      }
    | { kind: 'end'; endKind: 'win' | 'nomoves' }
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

  function nextRandomNumber(): number {
    return pickRandomGameNumber(
      (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0,
    );
  }

  const initialSettings = loadFreecellSettings();
  const engine = new FreecellEngine(
    initialSettings.options,
    nextRandomNumber(),
  );

  let hud = $state<HudSnapshot>(engine.getHudSnapshot());
  let stats = $state<FreecellStats>(initialSettings.stats);
  let session = $state<SessionStats>({ ...DEFAULT_SESSION_STATS });
  let outcomeRecorded = false;

  let customAtlas = $state.raw<CardAtlas | null>(null);
  let currentAtlas = $derived<CardAtlas>(
    customAtlas ?? getSharedDefaultCardAtlas(largeCards),
  );
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isDragOverFile = $state<boolean>(false);
  let byorNotice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);

  let windowEl: HTMLDivElement | null = null;
  let renderer: FreecellRenderer | null = null;
  let syncPlayfieldSize: (() => void) | null = null;

  let windowTitle = $derived(
    m.freecell_window_title({ num: String(hud.gameNumber) }),
  );

  function persistSettings(
    nextOptions: FreecellOptions = hud.options,
    nextStats: FreecellStats = stats,
  ): void {
    saveFreecellSettings({
      version: 1,
      options: { ...nextOptions },
      stats: { ...nextStats },
    });
  }

  function recordInProgressLossIfNeeded(): void {
    if (hud.moves > 0 && !hud.won && !outcomeRecorded) {
      const updated = recordLoss(stats, session);
      stats = updated.stats;
      session = updated.session;
      outcomeRecorded = true;
      persistSettings(hud.options, updated.stats);
    }
  }

  function showToast(text: string, isError = false): void {
    byorNotice = { text, isError };
    window.setTimeout(() => {
      if (byorNotice?.text === text) {
        byorNotice = null;
      }
    }, 4000);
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
    minWidth: 380,
    minHeight: 300,
    mobileBreakpoint: 648,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  const mountCanvas: Attachment<HTMLCanvasElement> = (canvasEl) => {
    const r = new FreecellRenderer(
      canvasEl,
      engine,
      {
        onHudChange: (nextHud) => {
          hud = nextHud;
        },
        onWin: (finalHud) => {
          hud = finalHud;
          if (!outcomeRecorded) {
            const updated = recordWin(stats, session);
            stats = updated.stats;
            session = updated.session;
            outcomeRecorded = true;
            persistSettings(finalHud.options, updated.stats);
          }
          activeDialog = { kind: 'end', endKind: 'win' };
        },
        onNoMoves: (finalHud) => {
          hud = finalHud;
          activeDialog = { kind: 'end', endKind: 'nomoves' };
        },
        onMoveRejected: (rejection) => {
          if (!hud.options.displayMessages) {
            return;
          }
          let msg = m.freecell_illegal_move();
          if (rejection.reason === 'supermove_limit') {
            msg = m.freecell_supermove_limit({
              required: String(rejection.required ?? 0),
              max: String(rejection.maxAllowed ?? 0),
            });
          } else if (rejection.reason === 'no_empty_freecell') {
            msg = m.freecell_no_empty_freecell();
          }
          activeDialog = {
            kind: 'message',
            title: m.freecell_title(),
            message: msg,
            mode: 'info',
          };
        },
        onAskMoveColumn: (req) => {
          activeDialog = {
            kind: 'moveColumn',
            fromCol: req.fromCol,
            toCol: req.toCol,
            maxStackCount: req.maxStackCount,
          };
        },
      },
      untrack(() => currentAtlas),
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
          FREECELL_DEFAULT_W,
          FREECELL_DEFAULT_H,
        );
        r.resize(next.width, next.height);
        return;
      }
      if (rect.width >= 624) {
        r.resize(Math.floor(rect.width), Math.floor(rect.height));
      } else {
        const logicalH = Math.max(
          421,
          Math.floor((624 * rect.height) / Math.max(1, rect.width)),
        );
        r.resize(624, logicalH);
      }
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

  function startNewRandomGame(): void {
    menuOpen = false;
    activeDialog = null;
    outcomeRecorded = false;
    renderer?.newGame(nextRandomNumber());
  }

  function startSpecificGame(gameNumber: number): void {
    menuOpen = false;
    activeDialog = null;
    outcomeRecorded = false;
    renderer?.newGame(gameNumber);
  }

  function performRestart(): void {
    menuOpen = false;
    activeDialog = null;
    outcomeRecorded = false;
    renderer?.restartGame();
  }

  function executePendingAction(action: PendingAction): void {
    if (action === 'new') {
      startNewRandomGame();
    } else if (action === 'restart') {
      performRestart();
    } else {
      activeDialog = { kind: 'select', suggested: nextRandomNumber() };
    }
  }

  function requestGameAction(action: PendingAction): void {
    menuOpen = false;
    if (hud.moves > 0 && !hud.won && !outcomeRecorded) {
      activeDialog = {
        kind: 'message',
        title: m.freecell_title(),
        message: m.freecell_resign_prompt(),
        mode: 'confirm',
        pendingAction: action,
      };
      return;
    }
    executePendingAction(action);
  }

  function openStats(): void {
    menuOpen = false;
    activeDialog = { kind: 'stats' };
  }

  function openOptions(): void {
    menuOpen = false;
    activeDialog = { kind: 'options' };
  }

  function openByor(): void {
    menuOpen = false;
    byorDialogError = null;
    activeDialog = { kind: 'byor' };
  }

  function handleUndo(): void {
    menuOpen = false;
    activeDialog = null;
    renderer?.undo();
  }

  function handleExit(): void {
    recordInProgressLossIfNeeded();
    menuOpen = false;
    activeDialog = null;
    onClose();
  }

  function handleOptionsConfirm(next: FreecellOptions): void {
    activeDialog = null;
    renderer?.applyOptions(next);
    persistSettings(next, stats);
  }

  function handleClearStats(): void {
    const cleared = clearAllStats();
    stats = cleared.stats;
    session = cleared.session;
    persistSettings(hud.options, cleared.stats);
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
        return;
      }
      renderer?.clearSelection();
      return;
    }
    if (activeDialog) {
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      requestGameAction('new');
      return;
    }
    if (e.key === 'F3') {
      e.preventDefault();
      requestGameAction('select');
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
    if (
      e.key === 'F10' ||
      (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'z')
    ) {
      e.preventDefault();
      handleUndo();
      return;
    }
    if (e.altKey) {
      const lower = e.key.toLowerCase();
      if (lower === 'p' || lower === 'g') {
        e.preventDefault();
        menuOpen = !menuOpen;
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
    'freecell-window',
    { 'is-maximized': maximized, 'is-minimized': minimized },
  ]}
  data-window-id="freecell"
  style:z-index={zIndex}
  role="application"
  aria-label={m.freecell_title()}
  onpointerdown={onFocus}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawFreecellIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="title-text">{windowTitle}</span>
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
          class="menu-item"
          onclick={() => requestGameAction('new')}
        >
          <span>{m.freecell_menu_new()}</span>
          <span class="menu-shortcut">F2</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={() => requestGameAction('select')}
        >
          <span>{m.freecell_menu_select()}</span>
          <span class="menu-shortcut">F3</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={() => requestGameAction('restart')}
        >
          <span>{m.freecell_menu_restart()}</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openStats}
        >
          <span>{m.freecell_menu_stats()}</span>
          <span class="menu-shortcut">F4</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openOptions}
        >
          <span>{m.freecell_menu_options()}</span>
          <span class="menu-shortcut">F5</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openByor}
        >
          <span>{m.freecell_menu_byor()}</span>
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
          <span class="menu-shortcut">F10</span>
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

  <div class="client-area freecell-client-area">
    <div class="playfield-wrap">
      <canvas
        {@attach mountCanvas}
        {@attach syncDisplayMode}
        class="freecell-canvas"
      ></canvas>

      {#if isDragOverFile}
        <div class="drop-overlay">{m.drop_dll_overlay()}</div>
      {/if}
    </div>

    <div class="status-bar" aria-live="polite">
      <span>{m.freecell_status_cards_left()} {hud.cardsLeft}</span>
    </div>
  </div>

  {#if byorNotice}
    <div class={['byor-toast', { 'is-error': byorNotice.isError }]}>
      {byorNotice.text}
    </div>
  {/if}
</div>

{#if !minimized && activeDialog}
  {#if activeDialog.kind === 'select'}
    <SelectGameDialog
      initialNumber={activeDialog.suggested}
      onConfirm={startSpecificGame}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'stats'}
    <StatsDialog
      {stats}
      {session}
      onClear={handleClearStats}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'options'}
    <FreecellOptionsDialog
      options={hud.options}
      onConfirm={handleOptionsConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'byor'}
    <ByorCardsDialog
      atlas={currentAtlas}
      byorError={byorDialogError}
      onLoadDllFile={handleLoadDllFile}
      onResetDefaultAtlas={handleResetDefaultAtlas}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'moveColumn'}
    {@const req = activeDialog}
    <MoveColumnDialog
      maxStackCount={req.maxStackCount}
      onMoveColumn={() => {
        activeDialog = null;
        renderer?.commitMoveColumn(req.fromCol, req.toCol, req.maxStackCount);
      }}
      onMoveSingle={() => {
        activeDialog = null;
        renderer?.commitMoveColumn(req.fromCol, req.toCol, 1);
      }}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'message'}
    {@const msgDlg = activeDialog}
    <FreecellMessageDialog
      title={msgDlg.title}
      message={msgDlg.message}
      mode={msgDlg.mode}
      onConfirm={() => {
        if (msgDlg.pendingAction) {
          recordInProgressLossIfNeeded();
          const action = msgDlg.pendingAction;
          activeDialog = null;
          executePendingAction(action);
        } else {
          activeDialog = null;
        }
      }}
      onCancel={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog.kind === 'end'}
    <FreecellEndDialog
      kind={activeDialog.endKind}
      gameNumber={hud.gameNumber}
      canUndo={hud.canUndo}
      onNewGame={(selectNumber) => {
        recordInProgressLossIfNeeded();
        if (selectNumber) {
          activeDialog = { kind: 'select', suggested: nextRandomNumber() };
        } else {
          startNewRandomGame();
        }
      }}
      onRestart={() => {
        recordInProgressLossIfNeeded();
        performRestart();
      }}
      onUndo={handleUndo}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {/if}
{/if}
