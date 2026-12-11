export interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocumentLike {
  readonly fullscreenEnabled?: boolean;
  readonly webkitFullscreenEnabled?: boolean;
  readonly fullscreenElement?: Element | null;
  readonly webkitFullscreenElement?: Element | null;
  readonly documentElement?: FullscreenElementLike | null;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void> | void;
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

const FULLSCREEN_EVENTS = [
  'fullscreenchange',
  'webkitfullscreenchange',
  'fullscreenerror',
] as const;

function resolveDocument(
  doc?: FullscreenDocumentLike | null,
): FullscreenDocumentLike | null {
  if (doc !== undefined) {
    return doc;
  }
  return typeof document !== 'undefined'
    ? (document as unknown as FullscreenDocumentLike)
    : null;
}

export function isFullscreenSupported(
  doc?: FullscreenDocumentLike | null,
): boolean {
  const target = resolveDocument(doc);
  const root = target?.documentElement;
  if (!target || !root) {
    return false;
  }
  const hasStandard =
    typeof root.requestFullscreen === 'function' &&
    target.fullscreenEnabled !== false;
  const hasWebkit =
    typeof root.webkitRequestFullscreen === 'function' &&
    target.webkitFullscreenEnabled !== false;
  return hasStandard || hasWebkit;
}

export function isDocumentFullscreen(
  doc?: FullscreenDocumentLike | null,
): boolean {
  const target = resolveDocument(doc);
  if (!target) {
    return false;
  }
  return Boolean(target.fullscreenElement ?? target.webkitFullscreenElement);
}

export async function toggleDocumentFullscreen(
  doc?: FullscreenDocumentLike | null,
): Promise<boolean> {
  const target = resolveDocument(doc);
  if (!target || !isFullscreenSupported(target)) {
    return false;
  }

  try {
    if (isDocumentFullscreen(target)) {
      if (typeof target.exitFullscreen === 'function') {
        await target.exitFullscreen();
      } else if (typeof target.webkitExitFullscreen === 'function') {
        await target.webkitExitFullscreen();
      }
    } else {
      const root = target.documentElement;
      if (root && typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
      } else if (root && typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
      }
    }
  } catch {
    // Browser policy, iframe restrictions, or unsupported environments may reject cleanly.
  }

  return isDocumentFullscreen(target);
}

export function subscribeFullscreenChange(
  onChange: (active: boolean) => void,
  doc?: FullscreenDocumentLike | null,
): () => void {
  const target = resolveDocument(doc);
  if (!target) {
    return () => {};
  }

  const sync = (): void => {
    onChange(isDocumentFullscreen(target));
  };

  for (const eventName of FULLSCREEN_EVENTS) {
    target.addEventListener(eventName, sync);
  }

  return () => {
    for (const eventName of FULLSCREEN_EVENTS) {
      target.removeEventListener(eventName, sync);
    }
  };
}
