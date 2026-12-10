<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import {
    DEFAULT_OPTIONS,
    SolitaireEngine,
    type HudSnapshot,
    type SolitaireOptions,
  } from '../core/solitaire';
  import { loadCardsDllFromBuffer } from '../pe';
  import { m } from '../paraglide/messages';
  import {
    DEFAULT_BACK_ID,
    SolitaireRenderer,
    createByorCardAtlas,
    createDefaultCardAtlas,
    type CardAtlas,
  } from '../renderer/solitaire';
  import AboutApp from './components/AboutApp.svelte';
  import DeckDialog from './components/DeckDialog.svelte';
  import LanguageApp from './components/LanguageApp.svelte';
  import OptionsDialog from './components/OptionsDialog.svelte';
  import StatusBar from './components/StatusBar.svelte';
  import Taskbar from './components/Taskbar.svelte';
  import WinDialog from './components/WinDialog.svelte';
  import { getActiveLocale } from './i18n/locale.svelte';
  import { drawSolitaireIcon } from './icons';

  type ActiveDialog = 'options' | 'deck' | 'win' | null;
  type FocusedApp = 'about' | 'language' | 'solitaire';

  const engine = new SolitaireEngine(DEFAULT_OPTIONS, Date.now() | 0);

  let hud = $state<HudSnapshot>(engine.getHudSnapshot());
  let currentAtlas = $state.raw<CardAtlas>(createDefaultCardAtlas());
  let selectedBackId = $state<number>(DEFAULT_BACK_ID);
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isMaximized = $state<boolean>(false);
  let isMinimized = $state<boolean>(false);
  let isClosed = $state<boolean>(false);

  // Separate Taskbar About & Language App window states
  let aboutOpen = $state<boolean>(false);
  let aboutMinimized = $state<boolean>(false);
  let languageOpen = $state<boolean>(false);
  let languageMinimized = $state<boolean>(false);
  let focusedApp = $state<FocusedApp>('solitaire');

  let isDragOverFile = $state<boolean>(false);
  let byorNotice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);

  let windowEl: HTMLDivElement | null = null;
  let renderer: SolitaireRenderer | null = null;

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
    if (aboutOpen && !aboutMinimized) {
      focusedApp = 'about';
    } else if (languageOpen && !languageMinimized) {
      focusedApp = 'language';
    }
  }

  function handleReopen(): void {
    isClosed = false;
    isMinimized = false;
    focusedApp = 'solitaire';
    engine.deal((Date.now() | 0) >>> 0);
    hud = engine.getHudSnapshot();
  }

  function pickFallbackFocus(exclude?: FocusedApp): void {
    if (exclude !== 'solitaire' && !isClosed && !isMinimized) {
      focusedApp = 'solitaire';
    } else if (exclude !== 'about' && aboutOpen && !aboutMinimized) {
      focusedApp = 'about';
    } else if (exclude !== 'language' && languageOpen && !languageMinimized) {
      focusedApp = 'language';
    }
  }

  function handleSelectSolitaireTask(): void {
    if (isClosed) {
      handleReopen();
      return;
    }
    if (isMinimized) {
      isMinimized = false;
      focusedApp = 'solitaire';
      return;
    }
    if (focusedApp === 'solitaire') {
      menuOpen = false;
      isMinimized = true;
      pickFallbackFocus('solitaire');
    } else {
      focusedApp = 'solitaire';
    }
  }

  function handleSelectAboutTask(): void {
    if (!aboutOpen) {
      aboutOpen = true;
      aboutMinimized = false;
      focusedApp = 'about';
      return;
    }
    if (aboutMinimized) {
      aboutMinimized = false;
      focusedApp = 'about';
      return;
    }
    if (focusedApp === 'about') {
      aboutMinimized = true;
      pickFallbackFocus('about');
    } else {
      focusedApp = 'about';
    }
  }

  function handleSelectLanguageTask(): void {
    if (!languageOpen) {
      languageOpen = true;
      languageMinimized = false;
      focusedApp = 'language';
      return;
    }
    if (languageMinimized) {
      languageMinimized = false;
      focusedApp = 'language';
      return;
    }
    if (focusedApp === 'language') {
      languageMinimized = true;
      pickFallbackFocus('language');
    } else {
      focusedApp = 'language';
    }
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
      showToast(m.byor_loaded({ backs: String(parsed.backs.size) }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : m.byor_invalid();
      byorDialogError = msg;
      showToast(msg, true);
    }
  }

  function handleResetDefaultAtlas(): void {
    const next = createDefaultCardAtlas();
    currentAtlas = next;
    renderer?.setAtlas(next);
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
    if (e.key === 'Escape') {
      if (activeDialog) {
        activeDialog = null;
        return;
      }
      if (menuOpen) {
        menuOpen = false;
        return;
      }
      if (aboutOpen && !aboutMinimized && focusedApp === 'about') {
        aboutOpen = false;
        pickFallbackFocus('about');
        return;
      }
      if (languageOpen && !languageMinimized && focusedApp === 'language') {
        languageOpen = false;
        pickFallbackFocus('language');
        return;
      }
    }

    if (isClosed || isMinimized) return;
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
      focusedApp = 'solitaire';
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
      <p style="margin: 0; font-weight: 700;">{m.session_closed()}</p>
      <button type="button" class="win2k-btn" onclick={handleReopen}>
        {m.session_reopen()}
      </button>
    </div>
  {:else if !isMinimized}
    <div
      {@attach attachWindow}
      class={['win2k-window', { 'is-maximized': isMaximized }]}
      role="application"
      aria-label={m.app_title()}
      onpointerdown={() => {
        focusedApp = 'solitaire';
      }}
      ondragover={handleDragOver}
      ondragleave={handleDragLeave}
      ondrop={handleDrop}
    >
      <header class={['title-bar', { 'is-inactive': focusedApp !== 'solitaire' }]}>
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
              isMinimized = true;
              pickFallbackFocus('solitaire');
            }}
          >
            _
          </button>
          <button
            type="button"
            class="win-ctrl-btn"
            aria-label={isMaximized ? m.win_restore() : m.win_maximize()}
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
          <canvas {@attach mountCanvas} class="solitaire-canvas"></canvas>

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
  {/if}

  {#if aboutOpen && !aboutMinimized}
    <AboutApp
      focused={focusedApp === 'about'}
      onFocus={() => {
        focusedApp = 'about';
      }}
      onMinimize={() => {
        aboutMinimized = true;
        pickFallbackFocus('about');
      }}
      onClose={() => {
        aboutOpen = false;
        aboutMinimized = false;
        pickFallbackFocus('about');
      }}
    />
  {/if}

  {#if languageOpen && !languageMinimized}
    <LanguageApp
      focused={focusedApp === 'language'}
      onFocus={() => {
        focusedApp = 'language';
      }}
      onMinimize={() => {
        languageMinimized = true;
        pickFallbackFocus('language');
      }}
      onClose={() => {
        languageOpen = false;
        languageMinimized = false;
        pickFallbackFocus('language');
      }}
    />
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

  <Taskbar
    {aboutOpen}
    {aboutMinimized}
    aboutFocused={focusedApp === 'about'}
    {languageOpen}
    {languageMinimized}
    languageFocused={focusedApp === 'language'}
    solitaireOpen={!isClosed}
    solitaireMinimized={isMinimized}
    solitaireFocused={focusedApp === 'solitaire'}
    {activeLocale}
    onSelectAbout={handleSelectAboutTask}
    onSelectLanguage={handleSelectLanguageTask}
    onSelectSolitaire={handleSelectSolitaireTask}
  />
</div>
