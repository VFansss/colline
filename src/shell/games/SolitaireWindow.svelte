<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { computeLargeCardLogicalSize } from '../../core/desktop';
  import {
    DEFAULT_SOLITAIRE_BACK_ID,
    SOLITAIRE_BACK_IDS,
    SolitaireEngine,
    type HudSnapshot,
    type SolitaireBackId,
    type SolitaireOptions,
  } from '../../core/solitaire';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { loadCardsDllFromBuffer } from '../../pe';
  import {
    SolitaireRenderer,
    createByorCardAtlas,
    getSharedDefaultCardAtlas,
    type CardAtlas,
  } from '../../renderer/solitaire';
  import DeckDialog from '../components/DeckDialog.svelte';
  import OptionsDialog from '../components/OptionsDialog.svelte';
  import StatusBar from '../components/StatusBar.svelte';
  import WinDialog from '../components/WinDialog.svelte';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { getActiveLocale } from '../i18n/locale.svelte';
  import { drawSolitaireIcon } from '../icons';
  import { loadSolitaireSettings, saveSolitaireSettings } from '../storage';

  type ActiveDialog = 'options' | 'deck' | 'win' | null;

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

  const initialSettings = loadSolitaireSettings();
  const engine = new SolitaireEngine(initialSettings.options, Date.now() | 0);

  let hud = $state<HudSnapshot>(engine.getHudSnapshot());
  let customAtlas = $state.raw<CardAtlas | null>(null);
  let currentAtlas = $derived<CardAtlas>(
    customAtlas ?? getSharedDefaultCardAtlas(largeCards),
  );
  let selectedBackId = $state<SolitaireBackId>(initialSettings.backId);
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isDragOverFile = $state<boolean>(false);
  let byorNotice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);

  let windowEl: HTMLDivElement | null = null;
  let renderer: SolitaireRenderer | null = null;
  let syncPlayfieldSize: (() => void) | null = null;

  let activeLocale = $derived(getActiveLocale());

  let currentOptions = $derived<SolitaireOptions>({
    drawMode: hud.drawMode,
    scoringMode: hud.scoringMode,
    timed: hud.timed,
    statusBar: hud.statusBar,
    outlineDragging: hud.outlineDragging,
    cumulativeScore: hud.cumulativeScore,
  });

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
    minWidth: 360,
    minHeight: 280,
    mobileBreakpoint: 615,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  const mountCanvas: Attachment<HTMLCanvasElement> = (canvasEl) => {
    const r = new SolitaireRenderer(
      canvasEl,
      engine,
      {
        onHudChange: (nextHud) => {
          hud = nextHud;
        },
        onWinReady: (finalHud) => {
          hud = finalHud;
          activeDialog = 'win';
        },
      },
      untrack(() => currentAtlas),
      untrack(() => selectedBackId),
    );
    renderer = r;

    const playfield = canvasEl.parentElement;
    const syncSize = () => {
      if (!playfield) return;
      const rect = playfield.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (largeCards) {
        const next = computeLargeCardLogicalSize(rect.width, rect.height, 585, 367);
        r.resize(next.width, next.height);
        return;
      }
      if (rect.width >= 585) {
        r.resize(Math.floor(rect.width), Math.floor(rect.height));
      } else {
        const logicalH = Math.max(
          367,
          Math.floor((585 * rect.height) / Math.max(1, rect.width)),
        );
        r.resize(585, logicalH);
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

  $effect(() => {
    if (!hud.started || hud.won || minimized || aboutOpen) {
      return;
    }
    const id = window.setInterval(() => {
      renderer?.tickSecond();
    }, 1000);
    return () => window.clearInterval(id);
  });

  function showToast(text: string, isError = false): void {
    byorNotice = { text, isError };
    window.setTimeout(() => {
      if (byorNotice?.text === text) {
        byorNotice = null;
      }
    }, 4000);
  }

  function handleDeal(): void {
    menuOpen = false;
    activeDialog = null;
    renderer?.deal((Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0);
  }

  function handleUndo(): void {
    menuOpen = false;
    renderer?.undo();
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

  function handleExit(): void {
    menuOpen = false;
    activeDialog = null;
    onClose();
  }

  function handleOptionsConfirm(next: SolitaireOptions): void {
    activeDialog = null;
    renderer?.applyOptions(next);
    saveSolitaireSettings({
      version: 1,
      options: next,
      backId: selectedBackId,
    });
  }

  function handleDeckConfirm(backId: number): void {
    const validBack = (SOLITAIRE_BACK_IDS as readonly number[]).includes(backId)
      ? (backId as SolitaireBackId)
      : DEFAULT_SOLITAIRE_BACK_ID;
    selectedBackId = validBack;
    renderer?.setBackId(validBack);
    activeDialog = null;
    saveSolitaireSettings({
      version: 1,
      options: currentOptions,
      backId: validBack,
    });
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
      return;
    }
    if (renderer?.interruptCascade()) {
      e.preventDefault();
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      handleDeal();
      return;
    }
    if (activeDialog) return;

    if (
      (e.ctrlKey && e.key.toLowerCase() === 'z') ||
      (e.altKey && e.key === 'Backspace')
    ) {
      e.preventDefault();
      handleUndo();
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
  class={['win2k-window', { 'is-maximized': maximized, 'is-minimized': minimized }]}
  data-window-id="solitaire"
  style:z-index={zIndex}
  role="application"
  aria-label={m.app_title()}
  onpointerdown={onFocus}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawSolitaireIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="title-text">{m.app_title()}</span>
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
          onclick={handleDeal}
        >
          <span>{m.menu_deal()}</span>
          <span class="menu-shortcut">F2</span>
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
          onclick={openDeck}
        >
          <span>{m.menu_deck()}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openOptions}
        >
          <span>{m.menu_options()}</span>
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

  <div class="client-area">
    <div class="playfield-wrap">
      <canvas
        {@attach mountCanvas}
        {@attach syncDisplayMode}
        class="solitaire-canvas"
      ></canvas>

      {#if isDragOverFile}
        <div class="drop-overlay">{m.drop_dll_overlay()}</div>
      {/if}
    </div>

    {#if hud.statusBar}
      <StatusBar
        score={hud.score}
        timeSeconds={hud.timeSeconds}
        scoringMode={hud.scoringMode}
        timed={hud.timed}
      />
    {/if}
  </div>

  {#if byorNotice}
    <div class={['byor-toast', { 'is-error': byorNotice.isError }]}>
      {byorNotice.text}
    </div>
  {/if}
</div>

{#if !minimized}
  {#if activeDialog === 'options'}
    <OptionsDialog
      options={currentOptions}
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
  {:else if activeDialog === 'win'}
    <WinDialog
      score={hud.score}
      timeSeconds={hud.timeSeconds}
      scoringMode={hud.scoringMode}
      timed={hud.timed}
      onDealAgain={handleDeal}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {/if}
{/if}
