<script lang="ts">
  import { untrack } from 'svelte';
  import type { SpiderOptions } from '../../core/spider';
  import { m } from '../../paraglide/messages';

  interface Props {
    options: SpiderOptions;
    onConfirm: (next: SpiderOptions) => void;
    onCancel: () => void;
  }

  let { options, onConfirm, onCancel }: Props = $props();

  let sound = $state<boolean>(untrack(() => options.sound));
  let showScore = $state<boolean>(untrack(() => options.showScore));
  let outlineDragging = $state<boolean>(untrack(() => options.outlineDragging));
  let animateDeal = $state<boolean>(untrack(() => options.animateDeal));
  let autoSave = $state<boolean>(untrack(() => options.autoSave));

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    onConfirm({
      sound,
      showScore,
      outlineDragging,
      animateDeal,
      autoSave,
    });
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="spider-opt-title"
  >
    <div class="dialog-title">
      <span id="spider-opt-title">{m.spider_opt_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body" onsubmit={handleSubmit}>
      <div class="spider-options-list">
        <label class="check-row">
          <input type="checkbox" bind:checked={sound} />
          <span>{m.spider_opt_sound()}</span>
        </label>
        <label class="check-row">
          <input type="checkbox" bind:checked={showScore} />
          <span>{m.spider_opt_show_score()}</span>
        </label>
        <label class="check-row">
          <input type="checkbox" bind:checked={outlineDragging} />
          <span>{m.spider_opt_outline_dragging()}</span>
        </label>
        <label class="check-row">
          <input type="checkbox" bind:checked={animateDeal} />
          <span>{m.spider_opt_animate_deal()}</span>
        </label>
        <label class="check-row">
          <input type="checkbox" bind:checked={autoSave} />
          <span>{m.spider_opt_auto_save()}</span>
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
