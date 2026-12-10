<script lang="ts">
  import type { ScoringMode } from '../../core/solitaire';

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
      <span id="win-title">Solitario</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label="Chiudi"
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body" style="min-width: 220px; text-align: center;">
      <p style="margin: 0 0 8px; font-weight: 700;">Complimenti, hai vinto!</p>
      {#if scoringMode !== 'none'}
        <p style="margin: 0 0 4px;">Punti finali: <strong>{scoreText}</strong></p>
      {/if}
      {#if timed}
        <p style="margin: 0 0 8px;">Tempo: <strong>{timeSeconds} s</strong></p>
      {/if}
      <p style="margin: 4px 0 0;">Vuoi distribuire una nuova mano?</p>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onDealAgain}
        >
          Sì
        </button>
        <button type="button" class="win2k-btn" onclick={onClose}>No</button>
      </div>
    </div>
  </div>
</div>
