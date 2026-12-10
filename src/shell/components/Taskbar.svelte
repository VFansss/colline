<script lang="ts">
  import { m } from '../../paraglide/messages';
  import type { Locale } from '../../paraglide/runtime';
  import { drawGlobeIcon, drawSolitaireIcon } from '../icons';

  interface Props {
    solitaireOpen: boolean;
    solitaireMinimized: boolean;
    solitaireFocused: boolean;
    languageOpen: boolean;
    languageMinimized: boolean;
    languageFocused: boolean;
    activeLocale: Locale;
    onSelectSolitaire: () => void;
    onSelectLanguage: () => void;
  }

  let {
    solitaireOpen,
    solitaireMinimized,
    solitaireFocused,
    languageOpen,
    languageMinimized,
    languageFocused,
    activeLocale,
    onSelectSolitaire,
    onSelectLanguage,
  }: Props = $props();
</script>

<footer class="taskbar-strip" aria-label={m.taskbar_aria()}>
  <div class="taskbar-apps">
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
