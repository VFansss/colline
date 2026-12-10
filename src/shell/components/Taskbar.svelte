<script lang="ts">
  import { m } from '../../paraglide/messages';
  import type { Locale } from '../../paraglide/runtime';
  import { drawAboutIcon, drawGlobeIcon, drawSolitaireIcon } from '../icons';

  interface Props {
    aboutOpen: boolean;
    aboutMinimized: boolean;
    aboutFocused: boolean;
    languageOpen: boolean;
    languageMinimized: boolean;
    languageFocused: boolean;
    solitaireOpen: boolean;
    solitaireMinimized: boolean;
    solitaireFocused: boolean;
    activeLocale: Locale;
    onSelectAbout: () => void;
    onSelectLanguage: () => void;
    onSelectSolitaire: () => void;
  }

  let {
    aboutOpen,
    aboutMinimized,
    aboutFocused,
    languageOpen,
    languageMinimized,
    languageFocused,
    solitaireOpen,
    solitaireMinimized,
    solitaireFocused,
    activeLocale,
    onSelectAbout,
    onSelectLanguage,
    onSelectSolitaire,
  }: Props = $props();
</script>

<footer class="taskbar-strip" aria-label={m.taskbar_aria()}>
  <div class="taskbar-apps">
    <button
      type="button"
      class={[
        'taskbar-app-btn',
        { 'is-active': aboutOpen && !aboutMinimized && aboutFocused },
      ]}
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
        { 'is-active': languageOpen && !languageMinimized && languageFocused },
      ]}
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

    <button
      type="button"
      class={[
        'taskbar-app-btn',
        { 'is-active': solitaireOpen && !solitaireMinimized && solitaireFocused },
      ]}
      onclick={onSelectSolitaire}
    >
      <canvas
        {@attach drawSolitaireIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span>{m.app_title()}</span>
    </button>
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
