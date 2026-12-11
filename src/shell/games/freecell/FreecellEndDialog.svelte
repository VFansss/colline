<script lang="ts">
  import { m } from '../../../paraglide/messages';

  interface Props {
    kind: 'win' | 'nomoves';
    gameNumber: number;
    canUndo: boolean;
    onNewGame: (selectNumber: boolean) => void;
    onRestart: () => void;
    onUndo: () => void;
    onClose: () => void;
  }

  let {
    kind,
    gameNumber,
    canUndo,
    onNewGame,
    onRestart,
    onUndo,
    onClose,
  }: Props = $props();

  let selectNext = $state<boolean>(false);
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-end-title"
  >
    <div class="dialog-title">
      <span id="fc-end-title">
        {kind === 'win' ? m.freecell_win_title() : m.freecell_nomoves_title()}
      </span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body fc-select-body">
      {#if kind === 'win'}
        <p class="fc-select-prompt" style="font-weight: 700;">
          {m.freecell_win_body({ num: String(gameNumber) })}
        </p>
        <p class="fc-select-prompt">{m.freecell_win_play_again()}</p>
        <div class="fc-end-checks">
          <label class="check-row">
            <input type="checkbox" bind:checked={selectNext} />
            <span>{m.freecell_win_select_next()}</span>
          </label>
        </div>

        <div class="dialog-actions">
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={() => onNewGame(selectNext)}
          >
            {m.btn_yes()}
          </button>
          <button type="button" class="win2k-btn" onclick={onClose}>
            {m.btn_no()}
          </button>
        </div>
      {:else}
        <p class="fc-select-prompt">
          {m.freecell_nomoves_body({ num: String(gameNumber) })}
        </p>

        <div class="dialog-actions">
          {#if canUndo}
            <button
              type="button"
              class="win2k-btn is-default"
              onclick={onUndo}
            >
              {m.freecell_nomoves_undo()}
            </button>
          {/if}
          <button type="button" class="win2k-btn" onclick={onRestart}>
            {m.freecell_nomoves_restart()}
          </button>
          <button
            type="button"
            class="win2k-btn"
            onclick={() => onNewGame(false)}
          >
            {m.freecell_nomoves_new()}
          </button>
          <button type="button" class="win2k-btn" onclick={onClose}>
            {m.btn_close()}
          </button>
        </div>
      {/if}
    </div>
  </div>
</div>
