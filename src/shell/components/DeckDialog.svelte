<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { BACK_ORDER, type CardAtlas } from '../../renderer/solitaire';

  interface Props {
    atlas: CardAtlas;
    selectedBackId: number;
    byorError: string | null;
    onConfirm: (backId: number) => void;
    onCancel: () => void;
    onLoadDllFile: (file: File) => void;
    onResetDefaultAtlas: () => void;
  }

  let {
    atlas,
    selectedBackId,
    byorError,
    onConfirm,
    onCancel,
    onLoadDllFile,
    onResetDefaultAtlas,
  }: Props = $props();

  let draftBackId = $derived<number>(selectedBackId);

  function paintBack(backId: number): Attachment<HTMLCanvasElement> {
    return (node) => {
      const ctx = node.getContext('2d');
      const sprite = atlas.backs.get(backId);
      if (!ctx || !sprite) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, node.width, node.height);
      ctx.drawImage(sprite, 0, 0, node.width, node.height);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, node.width, 1);
      ctx.fillRect(0, node.height - 1, node.width, 1);
      ctx.fillRect(0, 0, 1, node.height);
      ctx.fillRect(node.width - 1, 0, 1, node.height);
    };
  }

  function handleFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      onLoadDllFile(file);
    }
    input.value = '';
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window"
    role="dialog"
    aria-modal="true"
    aria-labelledby="deck-title"
  >
    <div class="dialog-title">
      <span id="deck-title">Mazzo</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label="Chiudi"
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <div class="dialog-body">
      <div class="deck-grid" role="radiogroup" aria-label="Seleziona dorso">
        {#each BACK_ORDER as backId (backId)}
          <button
            type="button"
            class={['deck-thumb-btn', { 'is-selected': draftBackId === backId }]}
            aria-label={`Dorso ${backId}`}
            aria-pressed={draftBackId === backId}
            onclick={() => {
              draftBackId = backId;
            }}
            ondblclick={() => onConfirm(backId)}
          >
            <canvas
              {@attach paintBack(backId)}
              class="deck-thumb-canvas"
              width="35"
              height="64"
            ></canvas>
          </button>
        {/each}
      </div>

      <div class="byor-footer">
        <label class="win2k-btn file-label-btn">
          <span>Carica cards.dll...</span>
          <input
            type="file"
            class="hidden-file-input"
            accept=".dll,.exe"
            onchange={handleFileChange}
          />
        </label>

        {#if atlas.isCustom}
          <button
            type="button"
            class="win2k-btn"
            onclick={onResetDefaultAtlas}
          >
            Ripristina predefinito
          </button>
        {/if}
      </div>

      {#if byorError}
        <p style="margin: 6px 0 0; color: #a00000;">{byorError}</p>
      {/if}

      <div class="dialog-actions">
        <button
          type="button"
          class="win2k-btn is-default"
          onclick={() => onConfirm(draftBackId)}
        >
          OK
        </button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          Annulla
        </button>
      </div>
    </div>
  </div>
</div>
