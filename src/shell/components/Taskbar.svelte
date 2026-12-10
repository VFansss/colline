<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { m } from '../../paraglide/messages';
  import type { Locale } from '../../paraglide/runtime';
  import type { GameId } from '../desktop/registry';
  import { drawAboutIcon, drawGlobeIcon } from '../icons';

  export interface TaskbarGameItem {
    readonly id: GameId;
    readonly title: string;
    readonly icon: Attachment<HTMLCanvasElement>;
    readonly open: boolean;
    readonly minimized: boolean;
    readonly focused: boolean;
  }

  interface Props {
    aboutOpen: boolean;
    languageOpen: boolean;
    languageMinimized: boolean;
    languageFocused: boolean;
    games: readonly TaskbarGameItem[];
    activeLocale: Locale;
    onSelectAbout: () => void;
    onSelectLanguage: () => void;
    onSelectGame: (id: GameId) => void;
  }

  let {
    aboutOpen,
    languageOpen,
    languageMinimized,
    languageFocused,
    games,
    activeLocale,
    onSelectAbout,
    onSelectLanguage,
    onSelectGame,
  }: Props = $props();
</script>

<footer class="taskbar-strip" aria-label={m.taskbar_aria()}>
  <div class="taskbar-apps">
    <button
      type="button"
      class={['taskbar-app-btn', { 'is-active': aboutOpen }]}
      aria-pressed={aboutOpen}
      onclick={onSelectAbout}
    >
      <canvas
        {@attach drawAboutIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span>{m.about_app_title()}</span>
    </button>

    <button
      type="button"
      class={[
        'taskbar-app-btn',
        {
          'is-active': languageOpen && !languageMinimized && languageFocused,
          'is-closed': !languageOpen,
        },
      ]}
      aria-pressed={languageOpen && !languageMinimized && languageFocused}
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

    <span class="taskbar-divider" aria-hidden="true"></span>

    {#each games as game (game.id)}
      <button
        type="button"
        data-taskbar-game={game.id}
        class={[
          'taskbar-app-btn',
          'taskbar-game-btn',
          {
            'is-active': game.open && !game.minimized && game.focused,
            'is-closed': !game.open,
          },
        ]}
        aria-pressed={game.open && !game.minimized && game.focused}
        title={game.open ? game.title : m.taskbar_reopen_game({ game: game.title })}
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
  </div>

  <button
    type="button"
    class="taskbar-tray-btn"
    aria-label={m.lang_app_title()}
    title={m.lang_app_title()}
    onclick={onSelectLanguage}
  >
    {activeLocale.toUpperCase()}
  </button>
</footer>
