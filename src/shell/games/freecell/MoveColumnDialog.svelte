<script lang="ts">
  import { m } from '../../../paraglide/messages';

  interface Props {
    maxStackCount: number;
    onMoveColumn: () => void;
    onMoveSingle: () => void;
    onCancel: () => void;
  }

  let { maxStackCount, onMoveColumn, onMoveSingle, onCancel }: Props = $props();
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-movecol-title"
  >
    <div class="dialog-title">
      <span id="fc-movecol-title">{m.freecell_move_col_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <div class="dialog-body fc-msg-body">
      <p class="fc-select-prompt">
        {m.freecell_move_col_prompt({ count: String(maxStackCount) })}
      </p>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onMoveColumn}
        >
          {m.freecell_move_col_stack()}
        </button>
        <button type="button" class="win2k-btn" onclick={onMoveSingle}>
          {m.freecell_move_col_single()}
        </button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          {m.btn_cancel()}
        </button>
      </div>
    </div>
  </div>
</div>
