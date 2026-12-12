import {
  computeCropDrawRect,
  getArtRectForSlot,
  type CardCropTransform,
  type CardFrameMode,
  type CardSlotDescriptor,
} from '../../core/cardBuilder';
import {
  CARD_H,
  CARD_W,
  clearCardCorners,
  createOffscreenCardCanvas,
  drawCardCornerIndices,
  strokeCardRoundedBorder,
  type CardAtlas,
} from '../solitaire';

export type SourceCardImage = HTMLImageElement | HTMLCanvasElement;

export function getSourceImageSize(source: SourceCardImage): {
  readonly width: number;
  readonly height: number;
} {
  if (source instanceof HTMLImageElement) {
    return {
      width: source.naturalWidth || source.width,
      height: source.naturalHeight || source.height,
    };
  }
  return {
    width: source.width,
    height: source.height,
  };
}

function drawInnerBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color = '#202020',
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x, y, 1, h);
  ctx.fillRect(x + w - 1, y, 1, h);
}

/**
 * Composes a final 71x96 card sprite ready for export or game atlases.
 */
export function composeCardCanvas(
  slot: CardSlotDescriptor,
  sourceImage: SourceCardImage | null,
  mode: CardFrameMode,
  crop: CardCropTransform,
  defaultAtlas: CardAtlas,
): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();

  if (!sourceImage) {
    const def =
      slot.kind === 'face'
        ? defaultAtlas.faces.get(slot.id)
        : defaultAtlas.backs.get(slot.id);
    if (def) {
      ctx.drawImage(def, 0, 0);
    }
    return canvas;
  }

  const { width: srcW, height: srcH } = getSourceImageSize(sourceImage);
  const artRect = getArtRectForSlot(slot.kind, mode);
  const srcRect = computeCropDrawRect(
    srcW,
    srcH,
    artRect.w,
    artRect.h,
    crop,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    sourceImage,
    srcRect.sx,
    srcRect.sy,
    srcRect.sw,
    srcRect.sh,
    artRect.x,
    artRect.y,
    artRect.w,
    artRect.h,
  );
  ctx.restore();

  ctx.imageSmoothingEnabled = false;
  if (mode === 'framed') {
    drawInnerBorder(
      ctx,
      artRect.x - 1,
      artRect.y - 1,
      artRect.w + 2,
      artRect.h + 2,
    );
    if (slot.kind === 'face' && slot.suit !== undefined && slot.rank !== undefined) {
      drawCardCornerIndices(ctx, slot.suit, slot.rank, false);
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

function buildFrameOverlaySprite(
  slot: CardSlotDescriptor,
  mode: CardFrameMode,
): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  const artRect = getArtRectForSlot(slot.kind, mode);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.clearRect(artRect.x, artRect.y, artRect.w, artRect.h);

  if (mode === 'framed') {
    drawInnerBorder(
      ctx,
      artRect.x - 1,
      artRect.y - 1,
      artRect.w + 2,
      artRect.h + 2,
    );
    if (slot.kind === 'face' && slot.suit !== undefined && slot.rank !== undefined) {
      drawCardCornerIndices(ctx, slot.suit, slot.rank, false);
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

const CORNER_CUTOUT_COORDS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [0, 1],
  [CARD_W - 2, 0],
  [CARD_W - 1, 0],
  [CARD_W - 1, 1],
  [0, CARD_H - 2],
  [0, CARD_H - 1],
  [1, CARD_H - 1],
  [CARD_W - 2, CARD_H - 1],
  [CARD_W - 1, CARD_H - 2],
  [CARD_W - 1, CARD_H - 1],
];

/**
 * Draws a crisp scaled (default 3x = 213x288) interactive crop preview canvas.
 */
export function drawCropPreviewCanvas(
  canvas: HTMLCanvasElement,
  slot: CardSlotDescriptor,
  sourceImage: SourceCardImage | null,
  mode: CardFrameMode,
  crop: CardCropTransform,
  defaultAtlas: CardAtlas,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleX = canvas.width / CARD_W;
  const scaleY = canvas.height / CARD_H;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!sourceImage) {
    const def =
      slot.kind === 'face'
        ? defaultAtlas.faces.get(slot.id)
        : defaultAtlas.backs.get(slot.id);
    if (def) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(def, 0, 0, canvas.width, canvas.height);
    }
    return;
  }

  const { width: srcW, height: srcH } = getSourceImageSize(sourceImage);
  const artRect = getArtRectForSlot(slot.kind, mode);
  const srcRect = computeCropDrawRect(
    srcW,
    srcH,
    artRect.w,
    artRect.h,
    crop,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    sourceImage,
    srcRect.sx,
    srcRect.sy,
    srcRect.sw,
    srcRect.sh,
    artRect.x * scaleX,
    artRect.y * scaleY,
    artRect.w * scaleX,
    artRect.h * scaleY,
  );
  ctx.restore();

  const overlay = buildFrameOverlaySprite(slot, mode);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);

  // Subtle crop window highlight for precision framing
  ctx.strokeStyle = 'rgba(0, 120, 215, 0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(
    Math.floor(artRect.x * scaleX) + 0.5,
    Math.floor(artRect.y * scaleY) + 0.5,
    Math.floor(artRect.w * scaleX) - 1,
    Math.floor(artRect.h * scaleY) - 1,
  );
  ctx.restore();

  for (const [cx, cy] of CORNER_CUTOUT_COORDS) {
    ctx.clearRect(cx * scaleX, cy * scaleY, scaleX, scaleY);
  }
}
