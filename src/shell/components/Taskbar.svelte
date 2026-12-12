<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { m } from '../../paraglide/messages';
  import type { Locale } from '../../paraglide/runtime';
  import type { GameId } from '../desktop/registry';
  import {
    drawCardBuilderIcon,
    drawCollineStartIcon,
    drawDisplayIcon,
    drawGlobeIcon,
  } from '../icons';
  import TrayClock from './TrayClock.svelte';

  export interface TaskbarGameItem {
    readonly id: GameId;
    readonly title: string;
    readonly icon: Attachment<HTMLCanvasElement>;
    readonly open: boolean;
    readonly minimized: boolean;
    readonly focused: boolean;
  }

  interface Props {
    startMenuOpen: boolean;
    displayOpen: boolean;
    displayMinimized: boolean;
    displayFocused: boolean;
    cardBuilderOpen: boolean;
    cardBuilderMinimized: boolean;
    cardBuilderFocused: boolean;
    languageOpen: boolean;
    languageMinimized: boolean;
    languageFocused: boolean;
    games: readonly TaskbarGameItem[];
    activeLocale: Locale;
    onToggleStartMenu: () => void;
    onSelectDisplay: () => void;
    onSelectCardBuilder: () => void;
    onSelectLanguage: () => void;
    onSelectGame: (id: GameId) => void;
  }

  let {
    startMenuOpen,
    displayOpen,
    displayMinimized,
    displayFocused,
    cardBuilderOpen,
    cardBuilderMinimized,
    cardBuilderFocused,
    languageOpen,
    languageMinimized,
    languageFocused,
    games,
    activeLocale,
    onToggleStartMenu,
    onSelectDisplay,
    onSelectCardBuilder,
    onSelectLanguage,
    onSelectGame,
  }: Props = $props();

  let openGames = $derived(games.filter((g) => g.open));
</script>

<footer class="taskbar-strip" aria-label={m.taskbar_aria()}>
  <button
    type="button"
    data-start-btn
    class={['start-btn', { 'is-active': startMenuOpen }]}
    aria-haspopup="menu"
    aria-expanded={startMenuOpen}
    onclick={onToggleStartMenu}
  >
    <canvas
      {@attach drawCollineStartIcon}
      class="title-icon"
      width="16"
      height="16"
      aria-hidden="true"
    ></canvas>
    <span>{m.start_button()}</span>
  </button>

  <span class="taskbar-divider" aria-hidden="true"></span>

  <div class="taskbar-apps">
    {#each openGames as game (game.id)}
      <button
        type="button"
        data-taskbar-game={game.id}
        class={[
          'taskbar-app-btn',
          'taskbar-game-btn',
          { 'is-active': !game.minimized && game.focused },
        ]}
        aria-pressed={!game.minimized && game.focused}
        title={game.title}
        onclick={() => onSelectGame(game.id)}
      >
        <canvas
          {@attach game.icon}
          class="title-icon"
          width="16"
          height="16"
          aria-hidden="true"
        ></canvas>
        <span>{game.title}</span>
      </button>
    {/each}

    {#if displayOpen}
      <button
        type="button"
        data-taskbar-app="display"
        class={[
          'taskbar-app-btn',
          { 'is-active': !displayMinimized && displayFocused },
        ]}
        aria-pressed={!displayMinimized && displayFocused}
        title={m.display_app_title()}
        onclick={onSelectDisplay}
      >
        <canvas
          {@attach drawDisplayIcon}
          class="title-icon"
          width="16"
          height="16"
          aria-hidden="true"
        ></canvas>
        <span>{m.display_taskbar_title()}</span>
      </button>
    {/if}

    {#if cardBuilderOpen}
      <button
        type="button"
        data-taskbar-app="card-builder"
        class={[
          'taskbar-app-btn',
          { 'is-active': !cardBuilderMinimized && cardBuilderFocused },
        ]}
        aria-pressed={!cardBuilderMinimized && cardBuilderFocused}
        title={m.cb_app_title()}
        onclick={onSelectCardBuilder}
      >
        <canvas
          {@attach drawCardBuilderIcon}
          class="title-icon"
          width="16"
          height="16"
          aria-hidden="true"
        ></canvas>
        <span>{m.cb_taskbar_title()}</span>
      </button>
    {/if}

    {#if languageOpen}
      <button
        type="button"
        data-taskbar-app="language"
        class={[
          'taskbar-app-btn',
          { 'is-active': !languageMinimized && languageFocused },
        ]}
        aria-pressed={!languageMinimized && languageFocused}
        title={m.lang_app_title()}
        onclick={onSelectLanguage}
      >
        <canvas
          {@attach drawGlobeIcon}
          class="title-icon"
          width="16"
          height="16"
          aria-hidden="true"
        ></canvas>
        <span>{m.lang_app_title()}</span>
      </button>
    {/if}
  </div>

  <div class="taskbar-tray">
    <button
      type="button"
      class="taskbar-tray-btn"
      aria-label={m.lang_app_title()}
      title={m.lang_app_title()}
      onclick={onSelectLanguage}
    >
      {activeLocale.toUpperCase()}
    </button>
    <TrayClock {activeLocale} />
  </div>
</footer>
