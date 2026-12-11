<script lang="ts">
  import { untrack } from 'svelte';
  import '../styles/hearts.css';
  import type { Attachment } from 'svelte/attachments';
  import { computeLargeCardLogicalSize } from '../../core/desktop';
  import {
    HeartsEngine,
    getPassTarget,
    sanitizeHeartsSettings,
    type HeartsHudSnapshot,
    type HeartsSettings,
    type Seat,
  } from '../../core/hearts';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { loadCardsDllFromBuffer } from '../../pe';
  import {
    DEFAULT_TABLE_H,
    DEFAULT_TABLE_W,
    HeartsRenderer,
    type ActionButtonLayout,
  } from '../../renderer/hearts';
  import {
    createByorCardAtlas,
    getSharedDefaultCardAtlas,
    type CardAtlas,
  } from '../../renderer/solitaire';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { getActiveLocale } from '../i18n/locale.svelte';
  import { GLOBAL_SETTINGS_NAME, appSettingsStore } from '../storage';
  import HeartsOptionsDialog from './HeartsOptionsDialog.svelte';
  import HeartsScoreDialog from './HeartsScoreDialog.svelte';
  import { drawHeartsIcon } from './heartsIcon';

  type ActiveDialog = 'score' | 'options' | null;

  const HEARTS_GAME_ID = 'hearts';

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

  const initialSettings = appSettingsStore.readGame(
    HEARTS_GAME_ID,
    GLOBAL_SETTINGS_NAME,
    sanitizeHeartsSettings,
  );
  let settings = $state<HeartsSettings>(initialSettings);

  const initialSeed = (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0;
  const engine = new HeartsEngine(initialSeed, initialSettings.targetScore);

  let hud = $state<HeartsHudSnapshot>(engine.getHudSnapshot());
  let customAtlas = $state.raw<CardAtlas | null>(null);
  let currentAtlas = $derived<CardAtlas>(
    customAtlas ?? getSharedDefaultCardAtlas(largeCards),
  );
  let actionLayout = $state<ActionButtonLayout>({
    x: 212,
    y: 237,
    w: 105,
    h: 28,
    leftPct: (212 / DEFAULT_TABLE_W) * 100,
    topPct: (237 / DEFAULT_TABLE_H) * 100,
    widthPct: (105 / DEFAULT_TABLE_W) * 100,
    heightPct: (28 / DEFAULT_TABLE_H) * 100,
  });
  let menuOpen = $state<boolean>(false);
  let activeDialog = $state<ActiveDialog>(null);
  let isDragOverFile = $state<boolean>(false);
  let byorNotice = $state<{ text: string; isError: boolean } | null>(null);
  let byorDialogError = $state<string | null>(null);

  let windowEl: HTMLDivElement | null = null;
  let renderer: HeartsRenderer | null = null;
  let syncPlayfieldSize: (() => void) | null = null;

  let activeLocale = $derived(getActiveLocale());

  let resolvedNames = $derived<readonly [string, string, string, string]>([
    settings.playerName.length > 0
      ? settings.playerName
      : m.hearts_default_player(),
    settings.aiNames[0],
    settings.aiNames[1],
    settings.aiNames[2],
  ]);

  let passButtonLabel = $derived.by(() => {
    if (hud.phase === 'pass_review') return m.btn_ok();
    if (hud.phase === 'hand_over') return m.hearts_btn_next_hand();
    if (hud.phase === 'game_over') return m.hearts_btn_new_game();
    if (hud.passDirection === 'left') return m.hearts_pass_left();
    if (hud.passDirection === 'right') return m.hearts_pass_right();
    return m.hearts_pass_across();
  });

  let showCanvasActionButton = $derived(
    hud.phase === 'passing' ||
      hud.phase === 'pass_review' ||
      ((hud.phase === 'hand_over' || hud.phase === 'game_over') &&
        activeDialog === null),
  );

  let statusInfo = $derived.by((): { text: string; isError: boolean } => {
    if (hud.lastError) {
      switch (hud.lastError) {
        case 'must_lead_two_clubs':
          return { text: m.hearts_err_must_lead_two_clubs(), isError: true };
        case 'must_follow_suit':
          return { text: m.hearts_err_must_follow_suit(), isError: true };
        case 'hearts_not_broken':
          return { text: m.hearts_err_hearts_not_broken(), isError: true };
        case 'no_points_first_trick':
          return { text: m.hearts_err_no_points_first_trick(), isError: true };
        default:
          break;
      }
    }

    if (hud.phase === 'passing') {
      const targetSeat = getPassTarget(0, hud.passDirection);
      const targetName = resolvedNames[targetSeat];
      if (hud.selectedPassCount < 3) {
        return {
          text: m.hearts_status_select_pass({
            player: targetName,
            count: String(hud.selectedPassCount),
          }),
          isError: false,
        };
      }
      return {
        text: m.hearts_status_confirm_pass({
          action: passButtonLabel,
          player: targetName,
        }),
        isError: false,
      };
    }

    if (hud.phase === 'pass_review') {
      return { text: m.hearts_status_accept_pass(), isError: false };
    }

    if (hud.phase === 'trick_complete' && hud.trickWinner !== null) {
      return {
        text: m.hearts_status_trick_taken({
          player: resolvedNames[hud.trickWinner],
        }),
        isError: false,
      };
    }

    if (hud.phase === 'hand_over') {
      return {
        text: m.hearts_status_hand_over({ hand: String(hud.handNumber) }),
        isError: false,
      };
    }

    if (hud.phase === 'game_over') {
      const winnerIdx: Seat = hud.winners[0] ?? 0;
      return {
        text: m.hearts_status_game_over({ winner: resolvedNames[winnerIdx] }),
        isError: false,
      };
    }

    if (hud.turnSeat === 0) {
      if (hud.trickIndex === 0 && hud.trickLeader === null && hud.hasTwoOfClubs) {
        return { text: m.hearts_status_lead_two_clubs(), isError: false };
      }
      return { text: m.hearts_status_your_turn(), isError: false };
    }

    return {
      text: m.hearts_status_ai_turn({ player: resolvedNames[hud.turnSeat] }),
      isError: false,
    };
  });

  $effect(() => {
    if (!renderer) return;
    renderer.setPlayerNames(resolvedNames);
    renderer.setSpeed(settings.speed);
    renderer.setSoundEnabled(settings.sound);
    renderer.setBackId(settings.backId);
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
    minHeight: 320,
    mobileBreakpoint: 615,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  const mountCanvas: Attachment<HTMLCanvasElement> = (canvasEl) => {
    const r = untrack(
      () =>
        new HeartsRenderer(
          canvasEl,
          engine,
          {
            onHudChange: (nextHud) => {
              hud = nextHud;
            },
            onLayoutChange: (btnLayout) => {
              actionLayout = btnLayout;
            },
            onHandEnd: (_result, finalHud) => {
              hud = finalHud;
              activeDialog = 'score';
            },
          },
          currentAtlas,
          settings.backId,
          settings.speed,
          settings.sound,
          resolvedNames,
        ),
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
          DEFAULT_TABLE_W,
          DEFAULT_TABLE_H,
        );
        r.resize(next.width, next.height);
        return;
      }
      if (rect.width >= DEFAULT_TABLE_W) {
        r.resize(Math.floor(rect.width), Math.floor(rect.height));
      } else {
        const logicalH = Math.max(
          DEFAULT_TABLE_H,
          Math.floor((DEFAULT_TABLE_W * rect.height) / Math.max(1, rect.width)),
        );
        r.resize(DEFAULT_TABLE_W, logicalH);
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

  function persistSettings(next: HeartsSettings): void {
    const sanitized = sanitizeHeartsSettings(next);
    settings = sanitized;
    appSettingsStore.writeGame(HEARTS_GAME_ID, GLOBAL_SETTINGS_NAME, sanitized);
  }

  function showToast(text: string, isError = false): void {
    byorNotice = { text, isError };
    window.setTimeout(() => {
      if (byorNotice?.text === text) {
        byorNotice = null;
      }
    }, 4000);
  }

  function handleNewGame(): void {
    menuOpen = false;
    activeDialog = null;
    renderer?.newGame(
      (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0,
    );
  }

  function handleNextHand(): void {
    activeDialog = null;
    renderer?.dealNextHand();
  }

  function handleCanvasActionButton(): void {
    if (hud.phase === 'passing') {
      renderer?.confirmPass();
    } else if (hud.phase === 'pass_review') {
      renderer?.acceptReceivedCards();
    } else if (hud.phase === 'hand_over') {
      handleNextHand();
    } else if (hud.phase === 'game_over') {
      handleNewGame();
    }
  }

  function toggleSound(): void {
    menuOpen = false;
    persistSettings({
      ...settings,
      sound: !settings.sound,
    });
  }

  function openScore(): void {
    menuOpen = false;
    activeDialog = 'score';
  }

  function openOptions(): void {
    menuOpen = false;
    byorDialogError = null;
    activeDialog = 'options';
  }

  function handleExit(): void {
    menuOpen = false;
    activeDialog = null;
    onClose();
  }

  function handleOptionsConfirm(next: HeartsSettings): void {
    activeDialog = null;
    persistSettings(next);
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
    if (target && !target.closest('.hearts-window .menu-bar')) {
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
    if (e.key === 'F2') {
      e.preventDefault();
      handleNewGame();
      return;
    }
    if (e.key === 'F4') {
      e.preventDefault();
      menuOpen = false;
      activeDialog = activeDialog === 'score' ? null : 'score';
      return;
    }
    if (activeDialog) return;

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
  class={[
    'win2k-window',
    'hearts-window',
    { 'is-maximized': maximized, 'is-minimized': minimized },
  ]}
  data-window-id="hearts"
  style:z-index={zIndex}
  role="application"
  aria-label={m.hearts_app_title()}
  onpointerdown={onFocus}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawHeartsIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="title-text">{m.hearts_app_title()}</span>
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
          onclick={handleNewGame}
        >
          <span>{m.hearts_menu_new()}</span>
          <span class="menu-shortcut">F2</span>
        </button>
        <div class="menu-separator" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openScore}
        >
          <span>{m.hearts_menu_score()}</span>
          <span class="menu-shortcut">F4</span>
        </button>
        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={settings.sound}
          class="menu-item"
          onclick={toggleSound}
        >
          <span>
            <span class="hearts-menu-check">{settings.sound ? '✓' : ''}</span>
            {m.hearts_menu_sound()}
          </span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          onclick={openOptions}
        >
          <span>{m.hearts_menu_options()}</span>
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
    <div class="hearts-playfield-wrap">
      <canvas
        {@attach mountCanvas}
        {@attach syncDisplayMode}
        class="hearts-canvas"
      ></canvas>

      {#if showCanvasActionButton}
        <button
          type="button"
          class="win2k-btn hearts-action-btn"
          style:left="{actionLayout.leftPct}%"
          style:top="{actionLayout.topPct}%"
          style:width="{actionLayout.widthPct}%"
          style:height="{actionLayout.heightPct}%"
          disabled={hud.phase === 'passing' && hud.selectedPassCount !== 3}
          onclick={handleCanvasActionButton}
        >
          {passButtonLabel}
        </button>
      {/if}

      {#if isDragOverFile}
        <div class="drop-overlay">{m.drop_dll_overlay()}</div>
      {/if}
    </div>

    <div class="hearts-status-bar" aria-live="polite">
      <span class={['hearts-status-msg', { 'is-error': statusInfo.isError }]}>
        {statusInfo.text}
      </span>
      <span class="hearts-status-meta">
        {#if hud.heartsBroken}
          <span class="hearts-broken-pill">♥ {m.hearts_status_broken()}</span>
        {/if}
        <span>{m.hearts_status_hand_badge({ hand: String(hud.handNumber) })}</span>
      </span>
    </div>
  </div>

  {#if byorNotice}
    <div class={['byor-toast', { 'is-error': byorNotice.isError }]}>
      {byorNotice.text}
    </div>
  {/if}
</div>

{#if !minimized}
  {#if activeDialog === 'score'}
    <HeartsScoreDialog
      playerNames={resolvedNames}
      scoreHistory={hud.scoreHistory}
      totalScores={hud.totalScores}
      phase={hud.phase}
      lastMoonShooter={hud.lastMoonShooter}
      winners={hud.winners}
      onNextHand={handleNextHand}
      onNewGame={handleNewGame}
      onClose={() => {
        activeDialog = null;
      }}
    />
  {:else if activeDialog === 'options'}
    <HeartsOptionsDialog
      {settings}
      defaultPlayerLabel={m.hearts_default_player()}
      atlas={currentAtlas}
      byorError={byorDialogError}
      onConfirm={handleOptionsConfirm}
      onCancel={() => {
        activeDialog = null;
      }}
      onLoadDllFile={handleLoadDllFile}
      onResetDefaultAtlas={handleResetDefaultAtlas}
    />
  {/if}
{/if}
