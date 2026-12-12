<script lang="ts">
  import { m } from '../../../paraglide/messages';
  import type { CardAtlas } from '../../../renderer/solitaire';

  interface Props {
    atlas: CardAtlas;
    byorError: string | null;
    onLoadDllFile: (file: File) => void;
    onResetDefaultAtlas: () => void;
    onClose: () => void;
  }

  let {
    atlas,
    byorError,
    onLoadDllFile,
    onResetDefaultAtlas,
    onClose,
  }: Props = $props();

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
    aria-labelledby="fc-byor-title"
  >
    <div class="dialog-title">
      <span id="fc-byor-title">{m.freecell_byor_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>

    <div class="dialog-body fc-byor-body">
      <p class="fc-byor-desc">{m.freecell_byor_desc()}</p>
      <p class="fc-byor-status">
        {atlas.isCustom
          ? m.freecell_byor_status_custom()
          : m.freecell_byor_status_default()}
      </p>

      <div class="byor-footer">
        <label class="win2k-btn file-label-btn">
          <span>{m.deck_load_dll()}</span>
          <input
            type="file"
            class="hidden-file-input"
            accept=".dll,.png,.jpg,.jpeg,.webp"
            onchange={handleFileChange}
          />
        </label>

        {#if atlas.isCustom}
          <button
            type="button"
            class="win2k-btn"
            onclick={onResetDefaultAtlas}
          >
            {m.deck_restore_default()}
          </button>
        {/if}
      </div>

      {#if byorError}
        <p class="fc-error-text">{byorError}</p>
      {/if}

      <div class="dialog-actions">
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
