<script lang="ts">
  import { m } from '../../paraglide/messages';

  interface Props {
    message: string;
    onClose: () => void;
  }

  let { message, onClose }: Props = $props();
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="spider-alert-title"
  >
    <div class="dialog-title">
      <span id="spider-alert-title">{m.spider_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body spider-alert-body">
      <div class="spider-alert-row">
        <span class="spider-alert-icon" aria-hidden="true">i</span>
        <p class="spider-alert-text">{message}</p>
      </div>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onClose}
        >
          {m.btn_ok()}
        </button>
      </div>
    </div>
  </div>
</div>
