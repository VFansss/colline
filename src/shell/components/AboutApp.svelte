<script lang="ts">
  import { m } from '../../paraglide/messages';
  import { drawAboutIcon } from '../icons';

  interface Props {
    focused: boolean;
    onFocus: () => void;
    onMinimize: () => void;
    onClose: () => void;
  }

  let { focused, onFocus, onMinimize, onClose }: Props = $props();
</script>

<div
  class={['win2k-window', 'about-window', { 'is-top': focused }]}
  role="dialog"
  aria-labelledby="about-app-title"
  tabindex="-1"
  onpointerdown={onFocus}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawAboutIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span id="about-app-title" class="title-text">{m.about_app_title()}</span>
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
    <div class="about-crt-screen">
      <p class="about-shutdown-text">
        <span class="about-shutdown-line">{m.about_shutdown_line1()}</span>
        <span class="about-shutdown-line">{m.about_shutdown_line2()}</span>
      </p>

      <a
        class="about-github-link"
        href="https://github.com/VFansss/colline"
        target="_blank"
        rel="noopener noreferrer"
      >
        {m.about_github_label()}
      </a>
    </div>

    <div class="dialog-actions">
      <button type="button" class="win2k-btn is-default" onclick={onClose}>
        {m.btn_close()}
      </button>
    </div>
  </div>
</div>
