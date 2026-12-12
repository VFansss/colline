<script lang="ts">
  import { m } from '../../paraglide/messages';
  import { formatAppVersion } from '../version';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();
</script>

<div
  class="about-fullscreen"
  role="dialog"
  aria-modal="true"
  aria-labelledby="about-shutdown-heading"
  tabindex="-1"
>
  <div class="about-fullscreen-center">
    <h1 id="about-shutdown-heading" class="about-shutdown-text">
      <span class="about-shutdown-line">{m.about_shutdown_line1()}</span>
      <span class="about-shutdown-line">{m.about_shutdown_line2()}</span>
    </h1>

    <a
      class="about-github-link"
      href="https://github.com/VFansss/colline"
      target="_blank"
      rel="noopener noreferrer"
    >
      {m.about_github_label()}
    </a>

    <a
      class="about-sponsor-link"
      href="https://paypal.me/VFansss"
      target="_blank"
      rel="noopener noreferrer"
    >
      {m.about_sponsor_label()}
    </a>

    <p class="about-version">
      {m.about_version({ version: formatAppVersion() })}
    </p>
  </div>

  <div class="about-fullscreen-footer">
    <button type="button" class="about-back-btn" onclick={onClose}>
      {m.about_back()}
    </button>
  </div>
</div>
