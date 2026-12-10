<script lang="ts">
  import type { ScoringMode } from '../../core/solitaire';

  interface Props {
    score: number;
    timeSeconds: number;
    scoringMode: ScoringMode;
    timed: boolean;
  }

  let { score, timeSeconds, scoringMode, timed }: Props = $props();

  let formattedVegas = $derived(
    score < 0 ? `-$${Math.abs(score)}` : `$${score}`,
  );
</script>

<div class="status-bar" aria-live="polite">
  {#if scoringMode === 'standard'}
    <span>Punti: {score}</span>
  {:else if scoringMode === 'vegas'}
    <span>
      Punti: <span class={{ 'status-negative': score < 0 }}>{formattedVegas}</span>
    </span>
  {/if}
  {#if timed}
    <span>Tempo: {timeSeconds}</span>
  {/if}
</div>
