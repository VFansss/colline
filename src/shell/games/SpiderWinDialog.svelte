<script lang="ts">
  import { m } from '../../paraglide/messages';

  interface Props {
    score: number;
    moves: number;
    isNewHighScore: boolean;
    onPlayAgain: () => void;
    onClose: () => void;
  }

  let { score, moves, isNewHighScore, onPlayAgain, onClose }: Props = $props();
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="spider-win-title"
  >
    <div class="dialog-title">
      <span id="spider-win-title">{m.spider_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body" style="min-width: 236px; text-align: center;">
      <p style="margin: 0 0 8px; font-weight: 700;">{m.win_congrats()}</p>
      <p style="margin: 0 0 4px;">
        {m.win_final_score()} <strong>{score}</strong>
      </p>
      <p style="margin: 0 0 6px;">
        {m.spider_win_moves()} <strong>{moves}</strong>
      </p>
      {#if isNewHighScore}
        <p style="margin: 0 0 8px; color: #0a246a; font-weight: 700;">
          {m.spider_win_high_score()}
        </p>
      {/if}
      <p style="margin: 4px 0 0;">{m.spider_win_play_again()}</p>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onPlayAgain}
        >
          {m.btn_yes()}
        </button>
        <button type="button" class="win2k-btn" onclick={onClose}>
          {m.btn_no()}
        </button>
      </div>
    </div>
  </div>
</div>
