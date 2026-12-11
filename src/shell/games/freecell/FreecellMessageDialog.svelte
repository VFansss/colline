<script lang="ts">
  import { m } from '../../../paraglide/messages';

  interface Props {
    title: string;
    message: string;
    mode: 'info' | 'confirm';
    onConfirm: () => void;
    onCancel?: () => void;
  }

  let { title, message, mode, onConfirm, onCancel }: Props = $props();

  function handleClose(): void {
    if (mode === 'confirm' && onCancel) {
      onCancel();
    } else {
      onConfirm();
    }
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-msg-title"
  >
    <div class="dialog-title">
      <span id="fc-msg-title">{title}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={handleClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body fc-msg-body">
      <div class="fc-msg-row">
        <span class="fc-msg-icon" aria-hidden="true">
          {mode === 'confirm' ? '?' : 'i'}
        </span>
        <p class="fc-msg-text">{message}</p>
      </div>

      <div class="dialog-actions">
        {#if mode === 'confirm'}
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onConfirm}
          >
            {m.btn_yes()}
          </button>
          <button type="button" class="win2k-btn" onclick={onCancel}>
            {m.btn_no()}
          </button>
        {:else}
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onConfirm}
          >
            {m.btn_ok()}
          </button>
        {/if}
      </div>
    </div>
  </div>
</div>
