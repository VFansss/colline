<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import {
    DEFAULT_AI_NAMES,
    type HeartsBackId,
    type HeartsSettings,
    type HeartsSpeed,
  } from '../../core/hearts';
  import { m } from '../../paraglide/messages';
  import { BACK_ORDER, type CardAtlas } from '../../renderer/solitaire';

  interface Props {
    settings: HeartsSettings;
    defaultPlayerLabel: string;
    atlas: CardAtlas;
    byorError: string | null;
    onConfirm: (next: HeartsSettings) => void;
    onCancel: () => void;
    onLoadDllFile: (file: File) => void;
    onResetDefaultAtlas: () => void;
  }

  let {
    settings,
    defaultPlayerLabel,
    atlas,
    byorError,
    onConfirm,
    onCancel,
    onLoadDllFile,
    onResetDefaultAtlas,
  }: Props = $props();

  let speed = $state<HeartsSpeed>(untrack(() => settings.speed));
  let sound = $state<boolean>(untrack(() => settings.sound));
  let playerName = $state<string>(untrack(() => settings.playerName));
  let westName = $state<string>(untrack(() => settings.aiNames[0]));
  let northName = $state<string>(untrack(() => settings.aiNames[1]));
  let eastName = $state<string>(untrack(() => settings.aiNames[2]));
  let backId = $state<HeartsBackId>(untrack(() => settings.backId));

  function paintBack(id: number): Attachment<HTMLCanvasElement> {
    return (node) => {
      const sprite = atlas.backs.get(id);
      const ctx = node.getContext('2d');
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

  function submit(e: SubmitEvent): void {
    e.preventDefault();
    onConfirm({
      version: 1,
      speed,
      sound,
      targetScore: settings.targetScore,
      playerName: playerName.trim().slice(0, 16),
      aiNames: [
        westName.trim().slice(0, 16) || DEFAULT_AI_NAMES[0],
        northName.trim().slice(0, 16) || DEFAULT_AI_NAMES[1],
        eastName.trim().slice(0, 16) || DEFAULT_AI_NAMES[2],
      ],
      backId,
    });
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window hearts-options-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="hearts-options-title"
  >
    <div class="dialog-title">
      <span id="hearts-options-title">{m.hearts_opt_title()}</span>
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
      <div class="hearts-options-top">
        <fieldset class="fieldset-2k">
          <legend>{m.hearts_opt_speed()}</legend>
          <label class="check-row">
            <input type="radio" name="heartsSpeed" value="slow" bind:group={speed} />
            <span>{m.hearts_opt_speed_slow()}</span>
          </label>
          <label class="check-row">
            <input type="radio" name="heartsSpeed" value="normal" bind:group={speed} />
            <span>{m.hearts_opt_speed_normal()}</span>
          </label>
          <label class="check-row">
            <input type="radio" name="heartsSpeed" value="fast" bind:group={speed} />
            <span>{m.hearts_opt_speed_fast()}</span>
          </label>
          <div style="margin-top: 4px;">
            <label class="check-row">
              <input type="checkbox" bind:checked={sound} />
              <span>{m.hearts_opt_sound()}</span>
            </label>
          </div>
        </fieldset>

        <fieldset class="fieldset-2k">
          <legend>{m.hearts_opt_names()}</legend>
          <div class="hearts-names-grid">
            <label for="hearts-name-south">{m.hearts_opt_name_south()}</label>
            <input
              id="hearts-name-south"
              type="text"
              class="hearts-name-input"
              maxlength="16"
              placeholder={defaultPlayerLabel}
              bind:value={playerName}
            />

            <label for="hearts-name-west">{m.hearts_opt_name_west()}</label>
            <input
              id="hearts-name-west"
              type="text"
              class="hearts-name-input"
              maxlength="16"
              bind:value={westName}
            />

            <label for="hearts-name-north">{m.hearts_opt_name_north()}</label>
            <input
              id="hearts-name-north"
              type="text"
              class="hearts-name-input"
              maxlength="16"
              bind:value={northName}
            />

            <label for="hearts-name-east">{m.hearts_opt_name_east()}</label>
            <input
              id="hearts-name-east"
              type="text"
              class="hearts-name-input"
              maxlength="16"
              bind:value={eastName}
            />
          </div>
        </fieldset>
      </div>

      <fieldset class="fieldset-2k hearts-deck-section">
        <legend>{m.hearts_opt_deck()}</legend>
        <div class="deck-grid" role="radiogroup" aria-label={m.deck_select_aria()}>
          {#each BACK_ORDER as id (id)}
            <button
              type="button"
              class={['deck-thumb-btn', { 'is-selected': backId === id }]}
              aria-label={m.deck_back_aria({ id: String(id) })}
              aria-pressed={backId === id}
              onclick={() => {
                backId = id;
              }}
            >
              <canvas
                {@attach paintBack(id)}
                class="deck-thumb-canvas"
                width="35"
                height="64"
              ></canvas>
            </button>
          {/each}
        </div>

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
          <p style="margin: 6px 0 0; color: #a00000;">{byorError}</p>
        {/if}
      </fieldset>

      <div class="dialog-actions">
        <button type="submit" class="win2k-btn is-default">{m.btn_ok()}</button>
        <button type="button" class="win2k-btn" onclick={onCancel}>
          {m.btn_cancel()}
        </button>
      </div>
    </form>
  </div>
</div>
