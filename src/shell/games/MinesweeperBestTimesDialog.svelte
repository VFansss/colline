<script lang="ts">
  import type { BestTimesTable } from '../../core/minesweeper';
  import { m } from '../../paraglide/messages';

  interface Props {
    bestTimes: BestTimesTable;
    title?: string;
    onReset: () => void;
    onClose: () => void;
  }

  let {
    bestTimes,
    title = m.mines_best_times_title(),
    onReset,
    onClose,
  }: Props = $props();

  let rows = $derived([
    {
      id: 'beginner',
      label: m.mines_best_beginner(),
      entry: bestTimes.beginner,
    },
    {
      id: 'intermediate',
      label: m.mines_best_intermediate(),
      entry: bestTimes.intermediate,
    },
    {
      id: 'expert',
      label: m.mines_best_expert(),
      entry: bestTimes.expert,
    },
  ]);
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window minesweeper-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="mines-best-title"
  >
    <div class="dialog-title">
      <span id="mines-best-title">{title}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body">
      <div class="minesweeper-best-grid">
        {#each rows as row (row.id)}
          <span class="minesweeper-best-level">{row.label}</span>
          <span class="minesweeper-best-time">
            {row.entry.seconds} {m.mines_seconds()}
          </span>
          <span class="minesweeper-best-name">
            {row.entry.name || m.mines_anonymous()}
          </span>
        {/each}
      </div>

      <div class="dialog-actions">
        <button type="button" class="win2k-btn" onclick={onReset}>
          {m.mines_reset_scores()}
        </button>
        <button type="button" class="win2k-btn is-default" onclick={onClose}>
          {m.btn_ok()}
        </button>
      </div>
    </div>
  </div>
</div>
