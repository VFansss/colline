<script lang="ts">
  import { untrack } from 'svelte';
  import type { FreecellOptions } from '../../../core/freecell';
  import { m } from '../../../paraglide/messages';

  interface Props {
    options: FreecellOptions;
    onConfirm: (next: FreecellOptions) => void;
    onCancel: () => void;
  }

  let { options, onConfirm, onCancel }: Props = $props();

  let displayMessages = $state<boolean>(untrack(() => options.displayMessages));
  let quickPlay = $state<boolean>(untrack(() => options.quickPlay));
  let doubleClickEmptyFreeCell = $state<boolean>(
    untrack(() => options.doubleClickEmptyFreeCell),
  );

  function submit(e: SubmitEvent): void {
    e.preventDefault();
    onConfirm({
      displayMessages,
      quickPlay,
      doubleClickEmptyFreeCell,
    });
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-opt-title"
  >
    <div class="dialog-title">
      <span id="fc-opt-title">{m.freecell_opt_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body" onsubmit={submit}>
      <div class="fc-options-layout">
        <div class="fc-options-list">
          <label class="check-row">
            <input type="checkbox" bind:checked={displayMessages} />
            <span>{m.freecell_opt_messages()}</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={quickPlay} />
            <span>{m.freecell_opt_quick_play()}</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={doubleClickEmptyFreeCell} />
            <span>{m.freecell_opt_dblclick()}</span>
          </label>
        </div>

        <div class="fc-options-actions">
          <button type="submit" class="win2k-btn is-default">
            {m.btn_ok()}
          </button>
          <button type="button" class="win2k-btn" onclick={onCancel}>
            {m.btn_cancel()}
          </button>
        </div>
      </div>
    </form>
  </div>
</div>
