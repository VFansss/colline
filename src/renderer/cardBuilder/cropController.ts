import {
  clampCropTransform,
  computeCropDrawRect,
  DEFAULT_CROP_TRANSFORM,
  getArtRectForSlot,
  type CardCropTransform,
  type CardFrameMode,
  type CardSlotDescriptor,
} from '../../core/cardBuilder';
import { CARD_W, type CardAtlas } from '../solitaire';
import {
  composeCardCanvas,
  drawCropPreviewCanvas,
  getSourceImageSize,
  type SourceCardImage,
} from './cardComposer';

export interface CropControllerConfig {
  readonly previewCanvas: HTMLCanvasElement;
  readonly actualSizeCanvas: HTMLCanvasElement | null;
  readonly defaultAtlas: CardAtlas;
  readonly onCommit: (crop: CardCropTransform) => void;
  readonly onCropLiveChange?: (crop: CardCropTransform) => void;
}

export interface CropControllerState {
  slot: CardSlotDescriptor;
  sourceImage: SourceCardImage | null;
  mode: CardFrameMode;
  crop: CardCropTransform;
}

export interface CropControllerHandle {
  updateState(next: CropControllerState): void;
  setActualSizeCanvas(canvas: HTMLCanvasElement | null): void;
  destroy(): void;
}

export function attachCropController(
  config: CropControllerConfig,
  initial: CropControllerState,
): CropControllerHandle {
  let state: CropControllerState = { ...initial };
  let actualSizeCanvas: HTMLCanvasElement | null = config.actualSizeCanvas;
  let activePointerId: number | null = null;
  let lastClientX = 0;
  let lastClientY = 0;
  let wheelCommitTimer: number | null = null;

  const repaintCanvases = () => {
    drawCropPreviewCanvas(
      config.previewCanvas,
      state.slot,
      state.sourceImage,
      state.mode,
      state.crop,
      config.defaultAtlas,
    );
    if (actualSizeCanvas) {
      const ctx = actualSizeCanvas.getContext('2d');
      if (ctx) {
        const composed = composeCardCanvas(
          state.slot,
          state.sourceImage,
          state.mode,
          state.crop,
          config.defaultAtlas,
        );
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(
          0,
          0,
          actualSizeCanvas.width,
          actualSizeCanvas.height,
        );
        ctx.drawImage(composed, 0, 0);
      }
    }
  };

  const applyDragDelta = (dxCssPx: number, dyCssPx: number) => {
    if (!state.sourceImage) return;
    const rect = config.previewCanvas.getBoundingClientRect();
    const cssScale =
      rect.width > 0 ? rect.width / CARD_W : config.previewCanvas.width / CARD_W;
    const artRect = getArtRectForSlot(state.slot.kind, state.mode);
    const { width: srcW, height: srcH } = getSourceImageSize(state.sourceImage);
    const srcRect = computeCropDrawRect(
      srcW,
      srcH,
      artRect.w,
      artRect.h,
      state.crop,
    );

    const slackX = srcW - srcRect.sw;
    const slackY = srcH - srcRect.sh;

    const dxSrc = (dxCssPx / cssScale) * (srcRect.sw / artRect.w);
    const dySrc = (dyCssPx / cssScale) * (srcRect.sh / artRect.h);

    const dOffsetX = slackX > 0.001 ? (2 * dxSrc) / slackX : 0;
    const dOffsetY = slackY > 0.001 ? (2 * dySrc) / slackY : 0;

    const nextCrop = clampCropTransform({
      zoom: state.crop.zoom,
      offsetX: state.crop.offsetX + dOffsetX,
      offsetY: state.crop.offsetY + dOffsetY,
    });
    state = { ...state, crop: nextCrop };
    repaintCanvases();
    config.onCropLiveChange?.(nextCrop);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !state.sourceImage) return;
    e.preventDefault();
    activePointerId = e.pointerId;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    config.previewCanvas.classList.add('is-dragging');
    try {
      config.previewCanvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    const dx = e.clientX - lastClientX;
    const dy = e.clientY - lastClientY;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    applyDragDelta(dx, dy);
  };

  const endPointerDrag = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    config.previewCanvas.classList.remove('is-dragging');
    try {
      if (config.previewCanvas.hasPointerCapture(e.pointerId)) {
        config.previewCanvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    config.onCommit(state.crop);
  };

  const onWheel = (e: WheelEvent) => {
    if (!state.sourceImage) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.15 : -0.15;
    const nextCrop = clampCropTransform({
      zoom: (state.crop.zoom || DEFAULT_CROP_TRANSFORM.zoom) + step,
      offsetX: state.crop.offsetX,
      offsetY: state.crop.offsetY,
    });
    state = { ...state, crop: nextCrop };
    repaintCanvases();
    config.onCropLiveChange?.(nextCrop);

    if (wheelCommitTimer !== null) {
      window.clearTimeout(wheelCommitTimer);
    }
    wheelCommitTimer = window.setTimeout(() => {
      wheelCommitTimer = null;
      config.onCommit(state.crop);
    }, 120);
  };

  config.previewCanvas.addEventListener('pointerdown', onPointerDown);
  config.previewCanvas.addEventListener('pointermove', onPointerMove);
  config.previewCanvas.addEventListener('pointerup', endPointerDrag);
  config.previewCanvas.addEventListener('pointercancel', endPointerDrag);
  config.previewCanvas.addEventListener('wheel', onWheel, { passive: false });

  repaintCanvases();

  return {
    updateState(next: CropControllerState) {
      state = { ...next };
      repaintCanvases();
    },
    setActualSizeCanvas(canvas: HTMLCanvasElement | null) {
      actualSizeCanvas = canvas;
      repaintCanvases();
    },
    destroy() {
      if (wheelCommitTimer !== null) {
        window.clearTimeout(wheelCommitTimer);
        wheelCommitTimer = null;
      }
      config.previewCanvas.classList.remove('is-dragging');
      config.previewCanvas.removeEventListener('pointerdown', onPointerDown);
      config.previewCanvas.removeEventListener('pointermove', onPointerMove);
      config.previewCanvas.removeEventListener('pointerup', endPointerDrag);
      config.previewCanvas.removeEventListener('pointercancel', endPointerDrag);
      config.previewCanvas.removeEventListener('wheel', onWheel);
    },
  };
}
