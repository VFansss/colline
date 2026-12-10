<script lang="ts">
  import type { DrawMode, ScoringMode, SolitaireOptions } from '../../core/solitaire';

  interface Props {
    options: SolitaireOptions;
    onConfirm: (next: SolitaireOptions) => void;
    onCancel: () => void;
  }

  let { options, onConfirm, onCancel }: Props = $props();

  let drawMode = $derived<DrawMode>(options.drawMode);
  let scoringMode = $derived<ScoringMode>(options.scoringMode);
  let timed = $derived<boolean>(options.timed);
  let statusBar = $derived<boolean>(options.statusBar);
  let outlineDragging = $derived<boolean>(options.outlineDragging);
  let cumulativeScore = $derived<boolean>(options.cumulativeScore);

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
      <span id="options-title">Opzioni</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label="Chiudi"
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body" onsubmit={submit}>
      <div class="options-grid">
        <fieldset class="fieldset-2k">
          <legend>Carte</legend>
          <label class="check-row">
            <input type="radio" name="drawMode" value={1} bind:group={drawMode} />
            <span>Una carta</span>
          </label>
          <label class="check-row">
            <input type="radio" name="drawMode" value={3} bind:group={drawMode} />
            <span>Tre carte</span>
          </label>
        </fieldset>

        <fieldset class="fieldset-2k">
          <legend>Punteggio</legend>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="standard"
              bind:group={scoringMode}
            />
            <span>Standard</span>
          </label>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="vegas"
              bind:group={scoringMode}
            />
            <span>Vegas</span>
          </label>
          <label class="check-row">
            <input
              type="radio"
              name="scoringMode"
              value="none"
              bind:group={scoringMode}
            />
            <span>Nessuno</span>
          </label>
        </fieldset>
      </div>

      <div class="options-checks">
        <div class="options-checks-col">
          <label class="check-row">
            <input type="checkbox" bind:checked={timed} />
            <span>Partita a tempo</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={statusBar} />
            <span>Barra di stato</span>
          </label>

          <label class="check-row">
            <input type="checkbox" bind:checked={outlineDragging} />
            <span>Trascina contorno</span>
          </label>
        </div>

        <div class="options-checks-col">
          <label class={['check-row', { 'is-disabled': scoringMode !== 'vegas' }]}>
            <input
              type="checkbox"
              bind:checked={cumulativeScore}
              disabled={scoringMode !== 'vegas'}
            />
            <span>Cumula punteggio</span>
          </label>
        </div>
      </div>

      <div class="dialog-actions">
        <button type="submit" class="win2k-btn is-default">OK</button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          Annulla
        </button>
      </div>
    </form>
  </div>
</div>
