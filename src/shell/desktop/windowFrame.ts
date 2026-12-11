import type { Attachment } from 'svelte/attachments';
import {
  clampWindowPosition,
  clampWindowRectToStage,
  computeResizedRect,
  type ResizeDirection,
  type StageSize,
  type WindowRect,
} from '../../core/desktop';
import type { WindowBounds } from '../../core/storage';

export interface WindowFrameConfig {
  readonly resizable: boolean;
  readonly minWidth: number;
  readonly minHeight: number;
  readonly mobileBreakpoint?: number;
  readonly isMaximized: () => boolean;
  readonly getBounds: () => WindowBounds | undefined;
  readonly onFocus: () => void;
  readonly onToggleMaximize?: () => void;
  readonly onCommitBounds: (bounds: WindowBounds) => void;
  readonly onGeometryApplied?: () => void;
}

const DRAG_THRESHOLD_PX = 3;

const RESIZE_HANDLES: readonly {
  readonly dir: ResizeDirection;
  readonly cursor: string;
}[] = [
  { dir: 'n', cursor: 'ns-resize' },
  { dir: 's', cursor: 'ns-resize' },
  { dir: 'e', cursor: 'ew-resize' },
  { dir: 'w', cursor: 'ew-resize' },
  { dir: 'ne', cursor: 'nesw-resize' },
  { dir: 'nw', cursor: 'nwse-resize' },
  { dir: 'se', cursor: 'nwse-resize' },
  { dir: 'sw', cursor: 'nesw-resize' },
];

function clearInlineGeometry(el: HTMLElement): void {
  el.classList.remove('is-custom-pos', 'is-custom-size');
  el.style.left = '';
  el.style.top = '';
  el.style.width = '';
  el.style.height = '';
}

function getStageSize(stage: HTMLElement | null): StageSize | null {
  if (!stage) {
    return null;
  }
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

export function createWindowFrame(config: WindowFrameConfig): {
  readonly attachFrame: Attachment<HTMLDivElement>;
  readonly syncFrame: Attachment<HTMLDivElement>;
} {
  const mobileBreakpoint = config.mobileBreakpoint ?? 615;
  let isInteracting = false;

  const applyGeometry = (el: HTMLDivElement): void => {
    if (isInteracting) {
      return;
    }

    const stage = el.parentElement;
    const stageSize = getStageSize(stage);
    const isMobile = !stageSize || stageSize.width <= mobileBreakpoint;

    if (isMobile || config.isMaximized()) {
      clearInlineGeometry(el);
      config.onGeometryApplied?.();
      return;
    }

    const bounds = config.getBounds();
    if (!bounds) {
      clearInlineGeometry(el);
      config.onGeometryApplied?.();
      return;
    }

    if (
      config.resizable &&
      bounds.width !== undefined &&
      bounds.height !== undefined
    ) {
      const clamped = clampWindowRectToStage(
        {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
        },
        {
          minWidth: config.minWidth,
          minHeight: config.minHeight,
        },
        stageSize,
      );
      el.classList.add('is-custom-pos', 'is-custom-size');
      el.style.left = `${clamped.x}px`;
      el.style.top = `${clamped.y}px`;
      el.style.width = `${clamped.width}px`;
      el.style.height = `${clamped.height}px`;
      config.onGeometryApplied?.();
      return;
    }

    el.classList.remove('is-custom-size');
    el.style.width = '';
    el.style.height = '';

    const curW = el.offsetWidth || config.minWidth;
    const curH = el.offsetHeight || config.minHeight;
    const clampedPos = clampWindowPosition(
      bounds.x,
      bounds.y,
      curW,
      curH,
      stageSize,
    );
    el.classList.add('is-custom-pos');
    el.style.left = `${clampedPos.x}px`;
    el.style.top = `${clampedPos.y}px`;
    config.onGeometryApplied?.();
  };

  const attachFrame: Attachment<HTMLDivElement> = (el) => {
    const stage = el.parentElement;
    const titleBar = el.querySelector<HTMLElement>(':scope > .title-bar');
    let activeCleanup: (() => void) | null = null;

    const endActiveInteraction = () => {
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
      isInteracting = false;
      document.body.classList.remove('is-window-interacting');
      document.body.style.cursor = '';
    };

    const handleTitleDblClick = (e: MouseEvent) => {
      if (!config.onToggleMaximize) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('.title-controls, button')) {
        return;
      }
      const stageSize = getStageSize(stage);
      if (!stageSize || stageSize.width <= mobileBreakpoint) {
        return;
      }
      config.onToggleMaximize();
    };

    const handleTitlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('.title-controls, button')) {
        return;
      }
      if (config.isMaximized()) {
        return;
      }
      const stageSize = getStageSize(stage);
      if (!stage || !stageSize || stageSize.width <= mobileBreakpoint) {
        return;
      }

      e.preventDefault();
      config.onFocus();
      endActiveInteraction();

      const stageRect = stage.getBoundingClientRect();
      const winRect = el.getBoundingClientRect();
      const startX = Math.round(winRect.left - stageRect.left);
      const startY = Math.round(winRect.top - stageRect.top);
      const winW = Math.max(1, Math.round(winRect.width));
      const winH = Math.max(1, Math.round(winRect.height));
      const hasCustomSize = el.classList.contains('is-custom-size');

      const downX = e.clientX;
      const downY = e.clientY;
      let dragging = false;
      let lastX = startX;
      let lastY = startY;

      const finishDrag = (commit: boolean) => {
        endActiveInteraction();
        if (commit && dragging) {
          config.onCommitBounds(
            hasCustomSize
              ? { x: lastX, y: lastY, width: winW, height: winH }
              : { x: lastX, y: lastY },
          );
        }
      };

      const onPointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - downX;
        const dy = moveEvent.clientY - downY;
        if (!dragging) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
            return;
          }
          dragging = true;
          isInteracting = true;
          document.body.classList.add('is-window-interacting');
          el.classList.add('is-custom-pos');
        }

        const currentStage = getStageSize(stage) ?? stageSize;
        const pos = clampWindowPosition(
          startX + dx,
          startY + dy,
          winW,
          winH,
          currentStage,
        );
        lastX = pos.x;
        lastY = pos.y;
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
      };

      const onPointerUp = () => finishDrag(true);
      const onPointerCancel = () => finishDrag(false);

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);

      activeCleanup = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      };
    };

    if (titleBar) {
      titleBar.addEventListener('dblclick', handleTitleDblClick);
      titleBar.addEventListener('pointerdown', handleTitlePointerDown);
    }

    const handleBinders: Array<{
      handle: HTMLDivElement;
      onPointerDown: (e: PointerEvent) => void;
    }> = [];

    if (config.resizable) {
      for (const spec of RESIZE_HANDLES) {
        const handle = document.createElement('div');
        handle.className = `win-resize-handle is-${spec.dir}`;
        handle.dataset.resizeDir = spec.dir;
        handle.setAttribute('aria-hidden', 'true');

        const onPointerDown = (e: PointerEvent) => {
          if (e.button !== 0 || config.isMaximized()) {
            return;
          }
          const stageSize = getStageSize(stage);
          if (!stage || !stageSize || stageSize.width <= mobileBreakpoint) {
            return;
          }

          e.preventDefault();
          config.onFocus();
          endActiveInteraction();

          const stageRect = stage.getBoundingClientRect();
          const winRect = el.getBoundingClientRect();
          const startRect: WindowRect = {
            x: Math.round(winRect.left - stageRect.left),
            y: Math.round(winRect.top - stageRect.top),
            width: Math.round(winRect.width),
            height: Math.round(winRect.height),
          };
          const downX = e.clientX;
          const downY = e.clientY;
          let lastRect: WindowRect = startRect;
          let changed = false;

          isInteracting = true;
          document.body.classList.add('is-window-interacting');
          document.body.style.cursor = spec.cursor;

          const finishResize = (commit: boolean) => {
            endActiveInteraction();
            if (commit && changed) {
              config.onCommitBounds({
                x: lastRect.x,
                y: lastRect.y,
                width: lastRect.width,
                height: lastRect.height,
              });
            }
          };

          const onPointerMove = (moveEvent: PointerEvent) => {
            const dx = moveEvent.clientX - downX;
            const dy = moveEvent.clientY - downY;
            const currentStage = getStageSize(stage) ?? stageSize;
            const nextRect = computeResizedRect(
              startRect,
              spec.dir,
              dx,
              dy,
              {
                minWidth: config.minWidth,
                minHeight: config.minHeight,
              },
              currentStage,
            );

            if (
              nextRect.x === lastRect.x &&
              nextRect.y === lastRect.y &&
              nextRect.width === lastRect.width &&
              nextRect.height === lastRect.height
            ) {
              return;
            }

            changed = true;
            lastRect = nextRect;
            el.classList.add('is-custom-pos', 'is-custom-size');
            el.style.left = `${nextRect.x}px`;
            el.style.top = `${nextRect.y}px`;
            el.style.width = `${nextRect.width}px`;
            el.style.height = `${nextRect.height}px`;
            config.onGeometryApplied?.();
          };

          const onPointerUp = () => finishResize(true);
          const onPointerCancel = () => finishResize(false);

          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerUp);
          window.addEventListener('pointercancel', onPointerCancel);

          activeCleanup = () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);
          };
        };

        handle.addEventListener('pointerdown', onPointerDown);
        el.appendChild(handle);
        handleBinders.push({ handle, onPointerDown });
      }
    }

    let stageObserver: ResizeObserver | null = null;
    if (stage && typeof ResizeObserver !== 'undefined') {
      stageObserver = new ResizeObserver(() => {
        applyGeometry(el);
      });
      stageObserver.observe(stage);
    }

    applyGeometry(el);

    return () => {
      endActiveInteraction();
      stageObserver?.disconnect();
      if (titleBar) {
        titleBar.removeEventListener('dblclick', handleTitleDblClick);
        titleBar.removeEventListener('pointerdown', handleTitlePointerDown);
      }
      for (const binder of handleBinders) {
        binder.handle.removeEventListener('pointerdown', binder.onPointerDown);
        binder.handle.remove();
      }
    };
  };

  const syncFrame: Attachment<HTMLDivElement> = (el) => {
    void config.isMaximized();
    void config.getBounds();
    applyGeometry(el);
  };

  return {
    attachFrame,
    syncFrame,
  };
}
