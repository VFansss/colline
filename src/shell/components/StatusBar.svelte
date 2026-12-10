<script lang="ts">
  import type { ScoringMode } from '../../core/solitaire';
  import { m } from '../../paraglide/messages';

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
    <span>{m.status_score()} {score}</span>
  {:else if scoringMode === 'vegas'}
    <span>
      {m.status_score()}
      <span class={{ 'status-negative': score < 0 }}>{formattedVegas}</span>
    </span>
  {/if}
  {#if timed}
    <span>{m.status_time()} {timeSeconds}</span>
  {/if}
</div>
