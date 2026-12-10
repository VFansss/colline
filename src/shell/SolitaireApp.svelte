<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import {
    DEFAULT_OPTIONS,
    SolitaireEngine,
    type HudSnapshot,
    type SolitaireOptions,
  } from '../core/solitaire';
  import {
    DEFAULT_BACK_ID,
    SolitaireRenderer,
    createByorCardAtlas,
    createDefaultCardAtlas,
    type CardAtlas,
  } from '../renderer/solitaire';
  import { loadCardsDllFromBuffer } from '../pe';
  import DeckDialog from './components/DeckDialog.svelte';
  import OptionsDialog from './components/OptionsDialog.svelte';
  import StatusBar from './components/StatusBar.svelte';
  import WinDialog from './components/WinDialog.svelte';

  type ActiveDialog = 'options' | 'deck' | 'win' | null;

  const engine = new SolitaireEngine(DEFAULT_OPTIONS, Date.now() | 0);

  let hud = $state<HudSnapshot>(engine.getHudSnapshot());
  let currentAtlas = $state.raw<CardAtlas>(createDefaultCardAtlas());
  let selectedBackId = $state<number>(DEFAULT_BACK_ID);
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isMaximized = $state<boolean>(false);
  let isMinimized = $state<boolean>(false);
  let isClosed = $state<boolean>(false);
  let isDragOverFile = $state<boolean>(false);
  let byorNotice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);

  let windowEl: HTMLDivElement | null = null;
  let renderer: SolitaireRenderer | null = null;

  let currentOptions = $derived<SolitaireOptions>({
    drawMode: hud.drawMode,
    scoringMode: hud.scoringMode,
    timed: hud.timed,
    statusBar: hud.statusBar,
    outlineDragging: hud.outlineDragging,
    cumulativeScore: hud.cumulativeScore,
  });

  const drawTitleIcon: Attachment<HTMLCanvasElement> = (canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 16, 16);
    // Original 16x16 dual-card mini pixel icon
    ctx.fillStyle = '#000000';
    ctx.fillRect(1, 2, 9, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(2, 3, 7, 10);
    ctx.fillStyle = '#FF0000';
    ctx.fillRect(4, 5, 3, 3);

    ctx.fillStyle = '#000000';
    ctx.fillRect(6, 4, 9, 11);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(7, 5, 7, 9);
    ctx.fillStyle = '#000000';
    ctx.fillRect(10, 8, 2, 3);
    ctx.fillRect(9, 9, 4, 2);
  };

  const attachWindow: Attachment<HTMLDivElement> = (el) => {
    windowEl = el;
    return () => {
      if (windowEl === el) {
        windowEl = null;
      }
    };
  };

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
      currentAtlas,
      selectedBackId,
    );
    renderer = r;

    const playfield = canvasEl.parentElement;
    const syncSize = () => {
      if (!playfield) return;
      const rect = playfield.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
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

    syncSize();
    const observer = new ResizeObserver(syncSize);
    if (playfield) {
      observer.observe(playfield);
    }

    return () => {
      observer.disconnect();
      r.destroy();
      if (renderer === r) {
        renderer = null;
      }
    };
  };

  $effect(() => {
    if (!hud.started || hud.won || isClosed || isMinimized) {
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
    isClosed = true;
    isMinimized = false;
  }

  function handleReopen(): void {
    isClosed = false;
    isMinimized = false;
    engine.deal((Date.now() | 0) >>> 0);
    hud = engine.getHudSnapshot();
  }

  function handleOptionsConfirm(next: SolitaireOptions): void {
    activeDialog = null;
    renderer?.applyOptions(next);
  }

  function handleDeckConfirm(backId: number): void {
    selectedBackId = backId;
    renderer?.setBackId(backId);
    activeDialog = null;
  }

  async function handleLoadDllFile(file: File): Promise<void> {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = loadCardsDllFromBuffer(buffer);
      const nextAtlas = createByorCardAtlas(parsed, createDefaultCardAtlas());
      currentAtlas = nextAtlas;
      renderer?.setAtlas(nextAtlas);
      byorDialogError = null;
      showToast(
        `Mazzo personalizzato caricato (52 carte, ${parsed.backs.size} dorsi).`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'File cards.dll non valido.';
      byorDialogError = msg;
      showToast(msg, true);
    }
  }

  function handleResetDefaultAtlas(): void {
    const next = createDefaultCardAtlas();
    currentAtlas = next;
    renderer?.setAtlas(next);
    byorDialogError = null;
    showToast('Mazzo predefinito ripristinato.');
  }

  function handleWindowPointerDown(e: PointerEvent): void {
    if (!menuOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && !target.closest('.menu-bar')) {
      menuOpen = false;
    }
  }

  function handleKeyDown(e: KeyboardEvent): void {
    if (isClosed) return;
    if (renderer?.interruptCascade()) {
      e.preventDefault();
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      handleDeal();
      return;
    }
    if (e.key === 'Escape') {
      if (activeDialog) {
        activeDialog = null;
      } else if (menuOpen) {
        menuOpen = false;
      }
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
    if (e.altKey && e.key.toLowerCase() === 'p') {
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

<div class={['desktop-viewport', { 'is-maximized': isMaximized }]}>
  {#if isClosed}
    <div class="desktop-closed-card">
      <p style="margin: 0; font-weight: 700;">Sessione di Solitario terminata.</p>
      <button type="button" class="win2k-btn" onclick={handleReopen}>
        Riapri Solitario
      </button>
    </div>
  {:else if isMinimized}
    <div class="taskbar-strip">
      <button
        type="button"
        class="win2k-btn"
        onclick={() => {
          isMinimized = false;
        }}
      >
        Solitario
      </button>
    </div>
  {:else}
    <div
      {@attach attachWindow}
      class={['win2k-window', { 'is-maximized': isMaximized }]}
      role="application"
      aria-label="Solitario"
      ondragover={handleDragOver}
      ondragleave={handleDragLeave}
      ondrop={handleDrop}
    >
      <header class="title-bar">
        <div class="title-left">
          <canvas
            {@attach drawTitleIcon}
            class="title-icon"
            width="16"
            height="16"
            aria-hidden="true"
          ></canvas>
          <span class="title-text">Solitario</span>
        </div>

        <div class="title-controls">
          <button
            type="button"
            class="win-ctrl-btn"
            aria-label="Riduci a icona"
            onclick={() => {
              menuOpen = false;
              isMinimized = true;
            }}
          >
            _
          </button>
          <button
            type="button"
            class="win-ctrl-btn"
            aria-label={isMaximized ? 'Ripristina dimensione' : 'Ingrandisci'}
            onclick={() => {
              menuOpen = false;
              isMaximized = !isMaximized;
            }}
          >
            {isMaximized ? '❐' : '□'}
          </button>
          <button
            type="button"
            class="win-ctrl-btn"
            aria-label="Chiudi"
            onclick={handleExit}
          >
            ×
          </button>
        </div>
      </header>

      <nav class="menu-bar" aria-label="Menu di gioco">
        <button
          type="button"
          class={['menu-root-btn', { 'is-open': menuOpen }]}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onclick={() => {
            menuOpen = !menuOpen;
          }}
        >
          Partita
        </button>

        {#if menuOpen}
          <div class="menu-dropdown" role="menu">
            <button
              type="button"
              role="menuitem"
              class="menu-item"
              onclick={handleDeal}
            >
              <span>Distribuisci</span>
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
              <span>Annulla</span>
              <span class="menu-shortcut">Ctrl+Z</span>
            </button>
            <button
              type="button"
              role="menuitem"
              class="menu-item"
              onclick={openDeck}
            >
              <span>Mazzo...</span>
            </button>
            <button
              type="button"
              role="menuitem"
              class="menu-item"
              onclick={openOptions}
            >
              <span>Opzioni...</span>
            </button>
            <div class="menu-separator" role="separator"></div>
            <button
              type="button"
              role="menuitem"
              class="menu-item"
              onclick={handleExit}
            >
              <span>Esci</span>
            </button>
          </div>
        {/if}
      </nav>

      <div class="client-area">
        <div class="playfield-wrap">
          <canvas {@attach mountCanvas} class="solitaire-canvas"></canvas>

          {#if isDragOverFile}
            <div class="drop-overlay">
              Rilascia qui cards.dll per applicare le carte
            </div>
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
  {/if}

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
</div>
