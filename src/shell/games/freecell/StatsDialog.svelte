<script lang="ts">
  import {
    computeWinPercent,
    type FreecellStats,
    type SessionStats,
  } from '../../../core/freecell';
  import { m } from '../../../paraglide/messages';

  interface Props {
    stats: FreecellStats;
    session: SessionStats;
    onClear: () => void;
    onClose: () => void;
  }

  let { stats, session, onClear, onClose }: Props = $props();

  let sessionPct = $derived(
    computeWinPercent(session.sessionWon, session.sessionLost),
  );
  let totalPct = $derived(computeWinPercent(stats.totalWon, stats.totalLost));

  let currentLabel = $derived(
    stats.currentStreak === 1
      ? m.freecell_stats_current_win1()
      : stats.currentStreak > 1
        ? m.freecell_stats_current_wins({ count: String(stats.currentStreak) })
        : stats.currentStreak === -1
          ? m.freecell_stats_current_loss1()
          : stats.currentStreak < -1
            ? m.freecell_stats_current_losses({
                count: String(Math.abs(stats.currentStreak)),
              })
            : '0',
  );
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fc-stats-title"
  >
    <div class="dialog-title">
      <span id="fc-stats-title">{m.freecell_stats_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body fc-stats-body">
      <div class="fc-stats-section">
        <div class="fc-stats-head">
          <span>{m.freecell_stats_session()}</span>
          <span>{sessionPct}%</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_won()}</span>
          <span>{session.sessionWon}</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_lost()}</span>
          <span>{session.sessionLost}</span>
        </div>
      </div>

      <div class="fc-stats-section">
        <div class="fc-stats-head">
          <span>{m.freecell_stats_total()}</span>
          <span>{totalPct}%</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_won()}</span>
          <span>{stats.totalWon}</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_lost()}</span>
          <span>{stats.totalLost}</span>
        </div>
      </div>

      <div class="fc-stats-section">
        <div class="fc-stats-head">
          <span>{m.freecell_stats_streaks()}</span>
          <span></span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_wins()}</span>
          <span>{stats.bestWinStreak}</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_losses()}</span>
          <span>{stats.bestLossStreak}</span>
        </div>
        <div class="fc-stats-row">
          <span>{m.freecell_stats_current()}</span>
          <span>{currentLabel}</span>
        </div>
      </div>

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={onClose}
        >
          {m.btn_ok()}
        </button>
        <button type="button" class="win2k-btn" onclick={onClear}>
          {m.freecell_stats_clear()}
        </button>
      </div>
    </div>
  </div>
</div>
