<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MAX_GAME_NUMBER, MIN_GAME_NUMBER } from '../../../core/freecell';
  import { m } from '../../../paraglide/messages';

  interface Props {
    initialNumber: number;
    onConfirm: (gameNumber: number) => void;
    onCancel: () => void;
  }

  let { initialNumber, onConfirm, onCancel }: Props = $props();

  let inputText = $state<string>(untrack(() => String(initialNumber)));
  let errorMsg = $state<string | null>(null);

  const focusInput: Attachment<HTMLInputElement> = (node) => {
    node.focus();
    node.select();
  };

  function submit(e: SubmitEvent): void {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!/^\d+$/.test(trimmed)) {
      errorMsg = m.freecell_select_invalid();
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (
      !Number.isInteger(parsed) ||
      parsed < MIN_GAME_NUMBER ||
      parsed > MAX_GAME_NUMBER
    ) {
      errorMsg = m.freecell_select_invalid();
      return;
    }
    onConfirm(parsed);
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-select-title"
  >
    <div class="dialog-title">
      <span id="fc-select-title">{m.freecell_select_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body fc-select-body" onsubmit={submit}>
      <p class="fc-select-prompt">{m.freecell_select_prompt()}</p>
      <input
        {@attach focusInput}
        type="text"
        inputmode="numeric"
        class="fc-select-input"
        aria-label={m.freecell_select_title()}
        bind:value={inputText}
      />

      {#if errorMsg}
        <p class="fc-error-text">{errorMsg}</p>
      {/if}

      <div class="dialog-actions">
        <button type="submit" class="win2k-btn is-default">{m.btn_ok()}</button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          {m.btn_cancel()}
        </button>
      </div>
    </form>
  </div>
</div>
