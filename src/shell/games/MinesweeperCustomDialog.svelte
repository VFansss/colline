<script lang="ts">
  import { untrack } from 'svelte';
  import { clampBoardConfig, type BoardConfig } from '../../core/minesweeper';
  import { m } from '../../paraglide/messages';

  interface Props {
    rows: number;
    cols: number;
    mines: number;
    title?: string;
    minesLabel?: string;
    onConfirm: (config: BoardConfig) => void;
    onCancel: () => void;
  }

  let {
    rows,
    cols,
    mines,
    title,
    minesLabel,
    onConfirm,
    onCancel,
  }: Props = $props();

  let resolvedTitle = $derived(title ?? m.mines_custom_title());
  let resolvedMinesLabel = $derived(minesLabel ?? m.mines_custom_mines());

  let rowsInput = $state<string>(String(untrack(() => rows)));
  let colsInput = $state<string>(String(untrack(() => cols)));
  let minesInput = $state<string>(String(untrack(() => mines)));

  function parseOrFallback(raw: string, fallback: number): number {
    const parsed = Number.parseInt(raw.trim(), 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    const config = clampBoardConfig(
      parseOrFallback(rowsInput, rows),
      parseOrFallback(colsInput, cols),
      parseOrFallback(minesInput, mines),
    );
    onConfirm(config);
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window minesweeper-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="mines-custom-title"
  >
    <div class="dialog-title">
      <span id="mines-custom-title">{resolvedTitle}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body" onsubmit={handleSubmit}>
      <div class="minesweeper-custom-layout">
        <div class="minesweeper-custom-fields">
          <div class="minesweeper-field-row">
            <label for="mines-custom-height">{m.mines_custom_height()}</label>
            <input
              id="mines-custom-height"
              type="text"
              inputmode="numeric"
              class="minesweeper-input"
              bind:value={rowsInput}
            />
          </div>

          <div class="minesweeper-field-row">
            <label for="mines-custom-width">{m.mines_custom_width()}</label>
            <input
              id="mines-custom-width"
              type="text"
              inputmode="numeric"
              class="minesweeper-input"
              bind:value={colsInput}
            />
          </div>

          <div class="minesweeper-field-row">
            <label for="mines-custom-mines">{resolvedMinesLabel}</label>
            <input
              id="mines-custom-mines"
              type="text"
              inputmode="numeric"
              class="minesweeper-input"
              bind:value={minesInput}
            />
          </div>
        </div>

        <div class="minesweeper-custom-buttons">
          <button type="submit" class="win2k-btn is-default">{m.btn_ok()}</button>
          <button type="button" class="win2k-btn" onclick={onCancel}>
            {m.btn_cancel()}
          </button>
        </div>
      </div>
    </form>
  </div>
</div>
