<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import type { DisplaySettings, WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { drawDisplayIcon } from '../icons';
  import { drawMonitorPreview, drawPowerSunLogo } from './displayArtwork';

  interface Props {
    focused: boolean;
    bounds?: WindowBounds | undefined;
    zIndex: number;
    settings: DisplaySettings;
    isFullscreen: boolean;
    fullscreenSupported: boolean;
    onFocus: () => void;
    onMinimize: () => void;
    onCommitBounds?: (bounds: WindowBounds) => void;
    onClose: () => void;
    onApply: (next: DisplaySettings) => void;
    onToggleFullscreen: () => void;
  }

  let {
    focused,
    bounds,
    zIndex,
    settings,
    isFullscreen,
    fullscreenSupported,
    onFocus,
    onMinimize,
    onCommitBounds,
    onClose,
    onApply,
    onToggleFullscreen,
  }: Props = $props();

  let draftLargeCards = $state<boolean>(untrack(() => settings.largeCards));
  let draftDefaultMaximized = $state<boolean>(
    untrack(() => settings.defaultMaximized),
  );

  let hasChanges = $derived(
    draftLargeCards !== settings.largeCards ||
      draftDefaultMaximized !== settings.defaultMaximized,
  );

  const { attachFrame, syncFrame } = createWindowFrame({
    resizable: false,
    minWidth: 320,
    minHeight: 360,
    mobileBreakpoint: 615,
    isMaximized: () => false,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  const attachPreview: Attachment<HTMLCanvasElement> = (canvasEl) => {
    drawMonitorPreview(canvasEl, {
      largeCards: draftLargeCards,
      defaultMaximized: draftDefaultMaximized,
    });
  };

  function handleApply(): void {
    onApply({
      largeCards: draftLargeCards,
      defaultMaximized: draftDefaultMaximized,
    });
  }

  function handleOk(): void {
    if (hasChanges) {
      handleApply();
    }
    onClose();
  }
</script>

<div
  {@attach attachFrame}
  {@attach syncFrame}
  class={['win2k-window', 'display-window']}
  data-window-id="display"
  style:z-index={zIndex}
  role="dialog"
  aria-labelledby="display-app-title"
  tabindex="-1"
  onpointerdown={onFocus}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawDisplayIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span id="display-app-title" class="title-text">
        {m.display_app_title()}
      </span>
    </div>

    <div class="title-controls">
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_minimize()}
        onclick={onMinimize}
      >
        _
      </button>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.btn_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>
  </header>

  <div class="dialog-body display-body">
    <div class="display-sheet">
      <div class="display-preview-box">
        <canvas
          {@attach attachPreview}
          class="display-monitor-canvas"
          width="184"
          height="158"
          aria-label={m.display_preview_aria()}
        ></canvas>
      </div>

      <fieldset class="fieldset-2k display-fieldset">
        <legend>{m.display_group_options()}</legend>
        <div class="display-option-item">
          <label class="check-row">
            <input
              type="checkbox"
              data-display-opt="largeCards"
              bind:checked={draftLargeCards}
            />
            <span>{m.display_opt_large_cards()}</span>
          </label>
          <p class="display-opt-hint">{m.display_opt_large_cards_hint()}</p>
        </div>

        <div class="display-option-item">
          <label class="check-row">
            <input
              type="checkbox"
              data-display-opt="defaultMaximized"
              bind:checked={draftDefaultMaximized}
            />
            <span>{m.display_opt_default_maximized()}</span>
          </label>
          <p class="display-opt-hint">
            {m.display_opt_default_maximized_hint()}
          </p>
        </div>
      </fieldset>

      <fieldset class="fieldset-2k display-fieldset">
        <legend>{m.display_group_power()}</legend>
        <div class="display-power-row">
          <canvas
            {@attach drawPowerSunLogo}
            class="display-power-logo"
            width="84"
            height="48"
            aria-label={m.display_power_logo_aria()}
          ></canvas>
          <div class="display-power-col">
            <p class="display-power-desc">{m.display_power_desc()}</p>
            <div class="display-power-btn-wrap">
              <button
                type="button"
                class="win2k-btn"
                data-display-fullscreen-btn
                disabled={!fullscreenSupported}
                onclick={onToggleFullscreen}
              >
                {isFullscreen
                  ? m.start_menu_exit_fullscreen()
                  : m.start_menu_fullscreen()}
              </button>
            </div>
          </div>
        </div>
      </fieldset>
    </div>

    <div class="dialog-actions display-actions">
      <button type="button" class="win2k-btn is-default" onclick={handleOk}>
        {m.btn_ok()}
      </button>
      <button type="button" class="win2k-btn" onclick={onClose}>
        {m.btn_cancel()}
      </button>
      <button
        type="button"
        class="win2k-btn"
        data-display-apply
        disabled={!hasChanges}
        onclick={handleApply}
      >
        {m.display_btn_apply()}
      </button>
    </div>
  </div>
</div>
