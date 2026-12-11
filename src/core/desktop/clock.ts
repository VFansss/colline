const MS_PER_MINUTE = 60_000;
const MINUTE_TICK_BUFFER_MS = 50;

const TIME_FORMATTERS: Record<'it' | 'en', Intl.DateTimeFormat> = {
  it: new Intl.DateTimeFormat('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }),
  en: new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }),
};

const DATE_FORMATTERS: Record<'it' | 'en', Intl.DateTimeFormat> = {
  it: new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
  en: new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
};

/**
 * Computes milliseconds remaining until the next wall-clock minute boundary
 * plus a small 50ms buffer, clamped cleanly so background timers wake once a minute.
 */
export function msUntilNextMinute(now: Date): number {
  const elapsedMs = now.getSeconds() * 1000 + now.getMilliseconds();
  const remaining = MS_PER_MINUTE - elapsedMs + MINUTE_TICK_BUFFER_MS;
  return Math.min(MS_PER_MINUTE + MINUTE_TICK_BUFFER_MS, Math.max(MINUTE_TICK_BUFFER_MS, remaining));
}

export function formatTrayTime(now: Date, locale: 'it' | 'en'): string {
  return TIME_FORMATTERS[locale].format(now);
}

export function formatTrayDate(now: Date, locale: 'it' | 'en'): string {
  return DATE_FORMATTERS[locale].format(now);
}
