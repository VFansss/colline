<script lang="ts">
  import { untrack } from 'svelte';
  import type { SpiderDifficulty } from '../../core/spider';
  import { m } from '../../paraglide/messages';

  interface Props {
    difficulty: SpiderDifficulty;
    onConfirm: (next: SpiderDifficulty) => void;
    onCancel: () => void;
  }

  let { difficulty, onConfirm, onCancel }: Props = $props();

  let draft = $state<SpiderDifficulty>(untrack(() => difficulty));

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    onConfirm(draft);
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="spider-diff-title"
  >
    <div class="dialog-title">
      <span id="spider-diff-title">{m.spider_diff_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body spider-diff-body" onsubmit={handleSubmit}>
      <p class="spider-diff-prompt">{m.spider_diff_prompt()}</p>

      <div class="spider-difficulty-list">
        <label class="spider-diff-option">
          <span class="spider-diff-radio-group">
            <input type="radio" name="spiderDiff" value={1} bind:group={draft} />
            <span>{m.spider_diff_easy()}</span>
          </span>
          <span class="spider-suit-badges" aria-hidden="true">
            <span class="spider-suit-black">♠</span>
          </span>
        </label>

        <label class="spider-diff-option">
          <span class="spider-diff-radio-group">
            <input type="radio" name="spiderDiff" value={2} bind:group={draft} />
            <span>{m.spider_diff_medium()}</span>
          </span>
          <span class="spider-suit-badges" aria-hidden="true">
            <span class="spider-suit-black">♠</span>
            <span class="spider-suit-red">♥</span>
          </span>
        </label>

        <label class="spider-diff-option">
          <span class="spider-diff-radio-group">
            <input type="radio" name="spiderDiff" value={4} bind:group={draft} />
            <span>{m.spider_diff_hard()}</span>
          </span>
          <span class="spider-suit-badges" aria-hidden="true">
            <span class="spider-suit-black">♠</span>
            <span class="spider-suit-red">♥</span>
            <span class="spider-suit-black">♣</span>
            <span class="spider-suit-red">♦</span>
          </span>
        </label>
      </div>

      <div class="dialog-actions">
        <button type="submit" class="win2k-btn is-default">{m.btn_ok()}</button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          {m.btn_cancel()}
        </button>
      </div>
    </form>
  </div>
</div>
