import { describe, expect, it, vi } from 'vitest';
import {
  isDocumentFullscreen,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleDocumentFullscreen,
  type FullscreenDocumentLike,
} from '../fullscreen';

function createMockDoc(options?: {
  standard?: boolean;
  fullscreenEnabled?: boolean;
  webkit?: boolean;
  webkitFullscreenEnabled?: boolean;
  rejectRequest?: boolean;
  rejectExit?: boolean;
  withoutRoot?: boolean;
}): {
  doc: FullscreenDocumentLike;
  emit: (eventName: string) => void;
  listenerCount: (eventName: string) => number;
  setActive: (active: boolean) => void;
} {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  let activeElement: Element | null = null;
  const fakeRootElement = {} as Element;

  const useStandard = options?.standard ?? true;
  const useWebkit = options?.webkit ?? false;

  const doc: FullscreenDocumentLike = {
    ...(options?.fullscreenEnabled !== undefined
      ? { fullscreenEnabled: options.fullscreenEnabled }
      : {}),
    ...(options?.webkitFullscreenEnabled !== undefined
      ? { webkitFullscreenEnabled: options.webkitFullscreenEnabled }
      : {}),
    get fullscreenElement() {
      return useStandard ? activeElement : undefined;
    },
    get webkitFullscreenElement() {
      return useWebkit ? activeElement : undefined;
    },
    documentElement: options?.withoutRoot
      ? null
      : {
          ...(useStandard
            ? {
                requestFullscreen: vi.fn(async () => {
                  if (options?.rejectRequest) {
                    throw new Error('blocked');
                  }
                  activeElement = fakeRootElement;
                }),
              }
            : {}),
          ...(useWebkit
            ? {
                webkitRequestFullscreen: vi.fn(async () => {
                  if (options?.rejectRequest) {
                    throw new Error('webkit blocked');
                  }
                  activeElement = fakeRootElement;
                }),
              }
            : {}),
        },
    ...(useStandard
      ? {
          exitFullscreen: vi.fn(async () => {
            if (options?.rejectExit) {
              throw new Error('exit blocked');
            }
            activeElement = null;
          }),
        }
      : {}),
    ...(useWebkit
      ? {
          webkitExitFullscreen: vi.fn(async () => {
            if (options?.rejectExit) {
              throw new Error('webkit exit blocked');
            }
            activeElement = null;
          }),
        }
      : {}),
    addEventListener(type, listener) {
      let bucket = listeners.get(type);
      if (!bucket) {
        bucket = new Set();
        listeners.set(type, bucket);
      }
      bucket.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };

  return {
    doc,
    emit(eventName: string) {
      const event = { type: eventName } as Event;
      for (const listener of listeners.get(eventName) ?? []) {
        if (typeof listener === 'function') {
          listener(event);
        } else {
          listener.handleEvent(event);
        }
      }
    },
    listenerCount(eventName: string) {
      return listeners.get(eventName)?.size ?? 0;
    },
    setActive(active: boolean) {
      activeElement = active ? fakeRootElement : null;
    },
  };
}

describe('shell fullscreen helper', () => {
  it('checks standard, disabled, webkit-only, and missing document support', () => {
    expect(isFullscreenSupported(null)).toBe(false);

    const noRoot = createMockDoc({ withoutRoot: true });
    expect(isFullscreenSupported(noRoot.doc)).toBe(false);

    const stdEnabled = createMockDoc({ standard: true, fullscreenEnabled: true });
    expect(isFullscreenSupported(stdEnabled.doc)).toBe(true);

    const stdDisabled = createMockDoc({ standard: true, fullscreenEnabled: false });
    expect(isFullscreenSupported(stdDisabled.doc)).toBe(false);

    const webkitOnly = createMockDoc({
      standard: false,
      webkit: true,
      webkitFullscreenEnabled: true,
    });
    expect(isFullscreenSupported(webkitOnly.doc)).toBe(true);

    const webkitDisabled = createMockDoc({
      standard: false,
      webkit: true,
      webkitFullscreenEnabled: false,
    });
    expect(isFullscreenSupported(webkitDisabled.doc)).toBe(false);
  });

  it('toggles fullscreen on and off with standard API', async () => {
    const { doc } = createMockDoc({ standard: true, fullscreenEnabled: true });
    expect(isDocumentFullscreen(doc)).toBe(false);

    const entered = await toggleDocumentFullscreen(doc);
    expect(entered).toBe(true);
    expect(isDocumentFullscreen(doc)).toBe(true);

    const exited = await toggleDocumentFullscreen(doc);
    expect(exited).toBe(false);
    expect(isDocumentFullscreen(doc)).toBe(false);
  });

  it('toggles fullscreen with webkit fallback when standard API is absent', async () => {
    const { doc } = createMockDoc({
      standard: false,
      webkit: true,
      webkitFullscreenEnabled: true,
    });

    expect(await toggleDocumentFullscreen(doc)).toBe(true);
    expect(doc.documentElement?.webkitRequestFullscreen).toHaveBeenCalledTimes(1);

    expect(await toggleDocumentFullscreen(doc)).toBe(false);
    expect(doc.webkitExitFullscreen).toHaveBeenCalledTimes(1);
  });

  it('catches rejected fullscreen promises and returns false when unsupported', async () => {
    const unsupported = createMockDoc({ standard: true, fullscreenEnabled: false });
    expect(await toggleDocumentFullscreen(unsupported.doc)).toBe(false);

    const rejected = createMockDoc({
      standard: true,
      fullscreenEnabled: true,
      rejectRequest: true,
    });
    await expect(toggleDocumentFullscreen(rejected.doc)).resolves.toBe(false);

    rejected.setActive(true);
    const rejectedExit = createMockDoc({
      standard: true,
      fullscreenEnabled: true,
      rejectExit: true,
    });
    rejectedExit.setActive(true);
    await expect(toggleDocumentFullscreen(rejectedExit.doc)).resolves.toBe(true);
  });

  it('subscribes to standard and webkit fullscreen events and cleans up', () => {
    const { doc, emit, listenerCount, setActive } = createMockDoc({
      standard: true,
      webkit: true,
    });
    const events: boolean[] = [];
    const unsubscribe = subscribeFullscreenChange((active) => {
      events.push(active);
    }, doc);

    expect(listenerCount('fullscreenchange')).toBe(1);
    expect(listenerCount('webkitfullscreenchange')).toBe(1);
    expect(listenerCount('fullscreenerror')).toBe(1);

    setActive(true);
    emit('fullscreenchange');
    setActive(false);
    emit('webkitfullscreenchange');
    emit('fullscreenerror');

    expect(events).toEqual([true, false, false]);

    unsubscribe();
    expect(listenerCount('fullscreenchange')).toBe(0);
    expect(listenerCount('webkitfullscreenchange')).toBe(0);
    expect(listenerCount('fullscreenerror')).toBe(0);

    setActive(true);
    emit('fullscreenchange');
    expect(events).toEqual([true, false, false]);
  });
});
