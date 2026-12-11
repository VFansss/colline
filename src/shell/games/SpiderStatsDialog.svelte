<script lang="ts">
  import { untrack } from 'svelte';
  import type {
    SpiderDifficulty,
    SpiderDifficultyStats,
    SpiderStats,
  } from '../../core/spider';
  import { m } from '../../paraglide/messages';

  interface Props {
    initialTab: SpiderDifficulty;
    stats: SpiderStats;
    onReset: (difficulty: SpiderDifficulty) => void;
    onClose: () => void;
  }

  let { initialTab, stats, onReset, onClose }: Props = $props();

  let activeTab = $state<SpiderDifficulty>(untrack(() => initialTab));

  let current = $derived<SpiderDifficultyStats>(stats[activeTab]);
  let totalGames = $derived(current.wins + current.losses);
  let winPct = $derived(
    totalGames > 0 ? `${Math.round((current.wins / totalGames) * 100)}%` : '0%',
  );
  let streakText = $derived(
    current.currentStreak > 0
      ? m.spider_stats_streak_wins({ n: String(current.currentStreak) })
      : current.currentStreak < 0
        ? m.spider_stats_streak_losses({
            n: String(Math.abs(current.currentStreak)),
          })
        : m.spider_stats_streak_none(),
  );
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="spider-stats-title"
  >
    <div class="dialog-title">
      <span id="spider-stats-title">{m.spider_stats_title()}</span>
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
      <div class="spider-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 1}
          class={['spider-tab-btn', { 'is-active': activeTab === 1 }]}
          onclick={() => {
            activeTab = 1;
          }}
        >
          {m.spider_stats_tab_1()}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 2}
          class={['spider-tab-btn', { 'is-active': activeTab === 2 }]}
          onclick={() => {
            activeTab = 2;
          }}
        >
          {m.spider_stats_tab_2()}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 4}
          class={['spider-tab-btn', { 'is-active': activeTab === 4 }]}
          onclick={() => {
            activeTab = 4;
          }}
        >
          {m.spider_stats_tab_4()}
        </button>
      </div>

      <div class="spider-stats-panel" role="tabpanel">
        <div class="spider-stats-grid">
          <span>{m.spider_stats_high_score()}</span>
          <span class="spider-stats-val">{current.highScore}</span>

          <span>{m.spider_stats_wins()}</span>
          <span class="spider-stats-val">{current.wins}</span>

          <span>{m.spider_stats_losses()}</span>
          <span class="spider-stats-val">{current.losses}</span>

          <span>{m.spider_stats_win_pct()}</span>
          <span class="spider-stats-val">{winPct}</span>

          <span>{m.spider_stats_most_wins()}</span>
          <span class="spider-stats-val">{current.maxWinStreak}</span>

          <span>{m.spider_stats_most_losses()}</span>
          <span class="spider-stats-val">{current.maxLossStreak}</span>

          <span>{m.spider_stats_current_streak()}</span>
          <span class="spider-stats-val">{streakText}</span>
        </div>

        <div class="spider-stats-footer">
          <button
            type="button"
            class="win2k-btn"
            onclick={() => onReset(activeTab)}
          >
            {m.spider_stats_reset()}
          </button>
          <button
            type="button"
            class="win2k-btn is-default"
            onclick={onClose}
          >
            {m.btn_close()}
          </button>
        </div>
      </div>
    </div>
  </div>
</div>
