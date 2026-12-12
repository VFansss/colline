<script lang="ts">
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import { createWindowFrame } from '../desktop/windowFrame';
  import {
    changeLocale,
    getActiveLocale,
    resetToBrowserLocale,
  } from '../i18n/locale.svelte';
  import { drawGlobeIcon } from '../icons';

  interface Props {
    focused: boolean;
    bounds?: WindowBounds | undefined;
    zIndex: number;
    onFocus: () => void;
    onMinimize: () => void;
    onCommitBounds?: (bounds: WindowBounds) => void;
    onClose: () => void;
  }

  let {
    focused,
    bounds,
    zIndex,
    onFocus,
    onMinimize,
    onCommitBounds,
    onClose,
  }: Props = $props();

  let locale = $derived(getActiveLocale());

  const { attachFrame, syncFrame } = createWindowFrame({
    resizable: false,
    minWidth: 220,
    minHeight: 160,
    mobileBreakpoint: 615,
    isMaximized: () => false,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });
</script>

<div
  {@attach attachFrame}
  {@attach syncFrame}
  class={['win2k-window', 'lang-window']}
  data-window-id="language"
  style:z-index={zIndex}
  role="dialog"
  aria-labelledby="lang-app-title"
  tabindex="-1"
  onpointerdown={onFocus}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawGlobeIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span id="lang-app-title" class="title-text">{m.lang_app_title()}</span>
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

  <div class="dialog-body">
    <fieldset class="fieldset-2k">
      <legend>{m.lang_fieldset()}</legend>
      <label class="check-row">
        <input
          type="radio"
          name="appLocale"
          value="it"
          checked={locale === 'it'}
          onchange={() => changeLocale('it')}
        />
        <span>{m.lang_it()}</span>
      </label>
      <label class="check-row">
        <input
          type="radio"
          name="appLocale"
          value="en"
          checked={locale === 'en'}
          onchange={() => changeLocale('en')}
        />
        <span>{m.lang_en()}</span>
      </label>
    </fieldset>

    <p class="lang-hint">{m.lang_hint()}</p>

    <div class="dialog-actions">
      <button
        type="button"
        class="win2k-btn"
        onclick={resetToBrowserLocale}
      >
        {m.lang_browser_default()}
      </button>
      <button
        type="button"
        class="win2k-btn is-default"
        onclick={onClose}
      >
        {m.btn_close()}
      </button>
    </div>
  </div>
</div>
