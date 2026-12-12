<script lang="ts">
  import {
    formatTrayDate,
    formatTrayTime,
    msUntilNextMinute,
  } from '../../core/desktop';
  import type { Locale } from '../../paraglide/runtime';

  interface Props {
    activeLocale: Locale;
  }

  let { activeLocale }: Props = $props();

  let now = $state<Date>(new Date());

  let timeLabel = $derived(formatTrayTime(now, activeLocale));
  let dateTooltip = $derived(formatTrayDate(now, activeLocale));

  $effect(() => {
    let timerId: number | undefined;

    const scheduleNext = () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }
      if (document.hidden) {
        return;
      }
      timerId = window.setTimeout(() => {
        now = new Date();
        scheduleNext();
      }, msUntilNextMinute(new Date()));
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
          timerId = undefined;
        }
        return;
      }
      now = new Date();
      scheduleNext();
    };

    scheduleNext();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  });
</script>

<time class="taskbar-clock" datetime={now.toISOString()} title={dateTooltip}>
  {timeLabel}
</time>
