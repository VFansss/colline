<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { untrack } from 'svelte';
  import {
    MAX_PLAYER_NAME_LENGTH,
    type PresetDifficulty,
  } from '../../core/minesweeper';
  import { m } from '../../paraglide/messages';

  interface Props {
    difficulty: PresetDifficulty;
    initialName?: string;
    onSubmit: (name: string) => void;
    onCancel: () => void;
  }

  let {
    difficulty,
    initialName = '',
    onSubmit,
    onCancel,
  }: Props = $props();

  let playerName = $state<string>(
    untrack(() => initialName || m.mines_anonymous()),
  );

  let levelLabel = $derived(
    difficulty === 'beginner'
      ? m.mines_menu_beginner()
      : difficulty === 'intermediate'
        ? m.mines_menu_intermediate()
        : m.mines_menu_expert(),
  );

  const focusInput: Attachment<HTMLInputElement> = (el) => {
    el.focus();
    el.select();
  };

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    onSubmit(playerName);
  }
</script>

<div class="dialog-backdrop">
  <div
    class="dialog-window minesweeper-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="mines-record-title"
  >
    <div class="dialog-title">
      <span id="mines-record-title">{m.mines_record_title()}</span>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onCancel}
      >
        ×
      </button>
    </div>

    <form class="dialog-body minesweeper-record-body" onsubmit={handleSubmit}>
      <p class="minesweeper-record-text">
        {m.mines_record_prompt({ level: levelLabel })}
      </p>

      <input
        {@attach focusInput}
        type="text"
        class="minesweeper-input minesweeper-input-wide"
        maxlength={MAX_PLAYER_NAME_LENGTH}
        aria-label={m.mines_record_name_aria()}
        bind:value={playerName}
      />

      <div class="dialog-actions">
        <button type="submit" class="win2k-btn is-default">{m.btn_ok()}</button>
      </div>
    </form>
  </div>
</div>
