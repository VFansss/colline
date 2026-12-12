<script lang="ts">
  import { m } from '../../paraglide/messages';
  import type { GameId } from '../desktop/registry';
  import {
    drawAboutIcon,
    drawCardBuilderIcon,
    drawDisplayIcon,
    drawFullscreenIcon,
    drawGlobeIcon,
  } from '../icons';
  import type { TaskbarGameItem } from './Taskbar.svelte';

  interface Props {
    games: readonly TaskbarGameItem[];
    isFullscreen: boolean;
    fullscreenSupported: boolean;
    onLaunchGame: (id: GameId) => void;
    onLaunchDisplay: () => void;
    onLaunchCardBuilder: () => void;
    onToggleFullscreen: () => void;
    onLaunchLanguage: () => void;
    onOpenInfo: () => void;
  }

  let {
    games,
    isFullscreen,
    fullscreenSupported,
    onLaunchGame,
    onLaunchDisplay,
    onLaunchCardBuilder,
    onToggleFullscreen,
    onLaunchLanguage,
    onOpenInfo,
  }: Props = $props();
</script>

<div
  class="start-menu-popup"
  role="menu"
  aria-label={m.start_menu_aria()}
>
  <div class="start-menu-banner" aria-hidden="true">
    <span class="start-menu-brand">
      <span class="start-menu-brand-bold">Colline</span><span
        class="start-menu-brand-light">OS</span
      >
    </span>
  </div>

  <div class="start-menu-items">
    {#each games as game (game.id)}
      <button
        type="button"
        role="menuitem"
        class="start-menu-item"
        data-start-game={game.id}
        onclick={() => onLaunchGame(game.id)}
      >
        <canvas
          {@attach game.icon}
          class="start-menu-icon"
          width="16"
          height="16"
          aria-hidden="true"
        ></canvas>
        <span class="start-menu-label">{game.title}</span>
      </button>
    {/each}

    <button
      type="button"
      role="menuitem"
      class="start-menu-item"
      data-start-app="display"
      onclick={onLaunchDisplay}
    >
      <canvas
        {@attach drawDisplayIcon}
        class="start-menu-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="start-menu-label">{m.display_menu_label()}</span>
    </button>

    <button
      type="button"
      role="menuitem"
      class="start-menu-item"
      data-start-app="card-builder"
      onclick={onLaunchCardBuilder}
    >
      <canvas
        {@attach drawCardBuilderIcon}
        class="start-menu-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="start-menu-label">{m.cb_menu_label()}</span>
    </button>

    <button
      type="button"
      role="menuitem"
      class="start-menu-item"
      data-start-app="fullscreen"
      disabled={!fullscreenSupported}
      onclick={onToggleFullscreen}
    >
      <canvas
        {@attach drawFullscreenIcon}
        class="start-menu-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="start-menu-label">
        {isFullscreen
          ? m.start_menu_exit_fullscreen()
          : m.start_menu_fullscreen()}
      </span>
    </button>

    <button
      type="button"
      role="menuitem"
      class="start-menu-item"
      data-start-app="language"
      onclick={onLaunchLanguage}
    >
      <canvas
        {@attach drawGlobeIcon}
        class="start-menu-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="start-menu-label">{m.lang_app_title()}</span>
    </button>

    <div class="start-menu-separator" role="separator"></div>

    <button
      type="button"
      role="menuitem"
      class="start-menu-item"
      data-start-app="info"
      onclick={onOpenInfo}
    >
      <canvas
        {@attach drawAboutIcon}
        class="start-menu-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span class="start-menu-label">{m.start_menu_info()}</span>
    </button>
  </div>
</div>
