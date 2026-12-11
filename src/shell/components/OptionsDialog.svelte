<script lang="ts">
  import { untrack } from 'svelte';
  import type { DrawMode, ScoringMode, SolitaireOptions } from '../../core/solitaire';
  import { m } from '../../paraglide/messages';

  interface Props {
    options: SolitaireOptions;
    onConfirm: (next: SolitaireOptions) => void;
    onCancel: () => void;
  }

  let { options, onConfirm, onCancel }: Props = $props();

  let drawMode = $state<DrawMode>(untrack(() => options.drawMode));
  let scoringMode = $state<ScoringMode>(untrack(() => options.scoringMode));
  let timed = $state<boolean>(untrack(() => options.timed));
  let statusBar = $state<boolean>(untrack(() => options.statusBar));
  let outlineDragging = $state<boolean>(untrack(() => options.outlineDragging));
  let cumulativeScore = $state<boolean>(untrack(() => options.cumulativeScore));

  function submit(e: SubmitEvent): void {
    e.preventDefault();
    onConfirm({
      drawMode,
      scoringMode,
      timed,
      statusBar,
      outlineDragging,
      cumulativeScore,
    });
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="options-title"
  >
    <div class="dialog-title">
      <span id="options-title">{m.opt_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body" onsubmit={submit}>
      <div class="options-grid">
        <fieldset class="fieldset-2k">
          <legend>{m.opt_draw()}</legend>
          <label class="check-row">
            <input type="radio" name="drawMode" value={1} bind:group={drawMode} />
            <span>{m.opt_draw_one()}</span>
          </label>
          <label class="check-row">
            <input type="radio" name="drawMode" value={3} bind:group={drawMode} />
            <span>{m.opt_draw_three()}</span>
          </label>
        </fieldset>

        <fieldset class="fieldset-2k">
          <legend>{m.opt_scoring()}</legend>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="standard"
              bind:group={scoringMode}
            />
            <span>{m.opt_scoring_standard()}</span>
          </label>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="vegas"
              bind:group={scoringMode}
            />
            <span>{m.opt_scoring_vegas()}</span>
          </label>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="none"
              bind:group={scoringMode}
            />
            <span>{m.opt_scoring_none()}</span>
          </label>
        </fieldset>
      </div>

      <div class="options-checks">
        <div class="options-checks-col">
          <label class="check-row">
            <input type="checkbox" bind:checked={timed} />
            <span>{m.opt_timed()}</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={statusBar} />
            <span>{m.opt_status_bar()}</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={outlineDragging} />
            <span>{m.opt_outline_dragging()}</span>
          </label>
        </div>

        <div class="options-checks-col">
          <label class={['check-row', { 'is-disabled': scoringMode !== 'vegas' }]}>
            <input
              type="checkbox"
              bind:checked={cumulativeScore}
              disabled={scoringMode !== 'vegas'}
            />
            <span>{m.opt_cumulative()}</span>
          </label>
        </div>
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
