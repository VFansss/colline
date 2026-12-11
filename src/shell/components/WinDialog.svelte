<script lang="ts">
  import type { ScoringMode } from '../../core/solitaire';
  import { m } from '../../paraglide/messages';

  interface Props {
    score: number;
    timeSeconds: number;
    scoringMode: ScoringMode;
    timed: boolean;
    onDealAgain: () => void;
    onClose: () => void;
  }

  let {
    score,
    timeSeconds,
    scoringMode,
    timed,
    onDealAgain,
    onClose,
  }: Props = $props();

  let scoreText = $derived(
    scoringMode === 'vegas'
      ? score < 0
        ? `-$${Math.abs(score)}`
        : `$${score}`
      : String(score),
  );
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="win-title"
  >
    <div class="dialog-title">
      <span id="win-title">{m.app_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body" style="min-width: 220px; text-align: center;">
      <p style="margin: 0 0 8px; font-weight: 700;">{m.win_congrats()}</p>
      {#if scoringMode !== 'none'}
        <p style="margin: 0 0 4px;">
          {m.win_final_score()} <strong>{scoreText}</strong>
        </p>
      {/if}
      {#if timed}
        <p style="margin: 0 0 8px;">
          {m.win_time()} <strong>{timeSeconds} s</strong>
        </p>
      {/if}
      <p style="margin: 4px 0 0;">{m.win_deal_again()}</p>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onDealAgain}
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
