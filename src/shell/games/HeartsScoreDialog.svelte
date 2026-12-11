<script lang="ts">
  import type {
    HandScoreRecord,
    HeartsPhase,
    Seat,
  } from '../../core/hearts';
  import { m } from '../../paraglide/messages';

  interface Props {
    playerNames: readonly [string, string, string, string];
    scoreHistory: readonly HandScoreRecord[];
    totalScores: readonly [number, number, number, number];
    phase: HeartsPhase;
    lastMoonShooter: Seat | null;
    winners: readonly Seat[];
    onNextHand: () => void;
    onNewGame: () => void;
    onClose: () => void;
  }

  let {
    playerNames,
    scoreHistory,
    totalScores,
    phase,
    lastMoonShooter,
    winners,
    onNextHand,
    onNewGame,
    onClose,
  }: Props = $props();

  let winnerBannerText = $derived.by(() => {
    if (phase !== 'game_over' || winners.length === 0) {
      return null;
    }
    if (winners.length === 1) {
      const w = winners[0]!;
      return m.hearts_score_winner_single({ winner: playerNames[w] });
    }
    const list = winners.map((w) => playerNames[w]).join(', ');
    return m.hearts_score_winner_tie({ winners: list });
  });
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window hearts-score-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="hearts-score-title"
  >
    <div class="dialog-title">
      <span id="hearts-score-title">{m.hearts_score_title()}</span>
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
      <div class="hearts-score-scroll">
        {#if scoreHistory.length === 0}
          <p class="hearts-score-empty">{m.hearts_score_empty()}</p>
        {:else}
          <table class="hearts-score-table">
            <thead>
              <tr>
                <th>{m.hearts_score_hand_col()}</th>
                <th>{playerNames[0]}</th>
                <th>{playerNames[1]}</th>
                <th>{playerNames[2]}</th>
                <th>{playerNames[3]}</th>
              </tr>
            </thead>
            <tbody>
              {#each scoreHistory as rec (rec.handNumber)}
                <tr>
                  <td>{rec.handNumber}</td>
                  <td>{rec.points[0]}{rec.moonShooter === 0 ? ' ★' : ''}</td>
                  <td>{rec.points[1]}{rec.moonShooter === 1 ? ' ★' : ''}</td>
                  <td>{rec.points[2]}{rec.moonShooter === 2 ? ' ★' : ''}</td>
                  <td>{rec.points[3]}{rec.moonShooter === 3 ? ' ★' : ''}</td>
                </tr>
              {/each}
              <tr class="hearts-score-total">
                <td>{m.hearts_score_total_row()}</td>
                <td>{totalScores[0]}</td>
                <td>{totalScores[1]}</td>
                <td>{totalScores[2]}</td>
                <td>{totalScores[3]}</td>
              </tr>
            </tbody>
          </table>
        {/if}
      </div>

      {#if lastMoonShooter !== null && (phase === 'hand_over' || phase === 'game_over')}
        <p class="hearts-moon-banner">
          {m.hearts_score_moon({ player: playerNames[lastMoonShooter] })}
        </p>
      {/if}

      {#if winnerBannerText}
        <p class="hearts-winner-banner">{winnerBannerText}</p>
      {/if}

      <div class="dialog-actions">
        {#if phase === 'hand_over'}
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onNextHand}
          >
            {m.hearts_btn_next_hand()}
          </button>
        {:else if phase === 'game_over'}
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onNewGame}
          >
            {m.hearts_btn_new_game()}
          </button>
          <button type="button" class="win2k-btn" onclick={onClose}>
            {m.btn_close()}
          </button>
        {:else}
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onClose}
          >
            {m.btn_ok()}
          </button>
        {/if}
      </div>
    </div>
  </div>
</div>
