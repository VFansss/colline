import {
  DEFAULT_SOLITAIRE_BACK_ID,
  SOLITAIRE_BACK_IDS,
  type SolitaireBackId,
} from '../../core/solitaire';

export const CARD_W = 71;
export const CARD_H = 96;

/** Exact 2x6 card-back ID sequence observed in the Deck dialog. */
export const BACK_ORDER = SOLITAIRE_BACK_IDS;

export type BackId = SolitaireBackId;

export const DEFAULT_BACK_ID: BackId = DEFAULT_SOLITAIRE_BACK_ID;

export interface CardAtlas {
  readonly faces: ReadonlyMap<number, HTMLCanvasElement>;
  readonly backs: ReadonlyMap<number, HTMLCanvasElement>;
  readonly emptyFoundation: HTMLCanvasElement;
  readonly emptyStockRecycle: HTMLCanvasElement;
  readonly emptyStockBlocked: HTMLCanvasElement;
  readonly isCustom: boolean;
}

const CORNER_CUTOUTS: ReadonlyArray<readonly [number, number]> = [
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
 * Applies the 2px rounded corner transparency cutouts on a 71x96 ImageData buffer.
 */
export function applyCardCornerMaskToImageData(img: ImageData): void {
  const { data, width, height } = img;
  if (width !== CARD_W || height !== CARD_H) {
    return;
  }
  for (const [x, y] of CORNER_CUTOUTS) {
    const idx = (y * width + x) * 4;
    data[idx + 3] = 0;
  }
}

export function clearCardCorners(ctx: CanvasRenderingContext2D): void {
  for (const [x, y] of CORNER_CUTOUTS) {
    ctx.clearRect(x, y, 1, 1);
  }
}

export function createOffscreenCardCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D context for card sprite');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Draws the standard 1px #000000 rounded border matching the 71x96 card mask.
 */
export function strokeCardRoundedBorder(
  ctx: CanvasRenderingContext2D,
  color = '#000000',
): void {
  ctx.fillStyle = color;
  // Top & bottom straight edges
  ctx.fillRect(2, 0, CARD_W - 4, 1);
  ctx.fillRect(2, CARD_H - 1, CARD_W - 4, 1);
  // Left & right straight edges
  ctx.fillRect(0, 2, 1, CARD_H - 4);
  ctx.fillRect(CARD_W - 1, 2, 1, CARD_H - 4);
  // 4 diagonal corner pixels
  ctx.fillRect(1, 1, 1, 1);
  ctx.fillRect(CARD_W - 2, 1, 1, 1);
  ctx.fillRect(1, CARD_H - 2, 1, 1);
  ctx.fillRect(CARD_W - 2, CARD_H - 2, 1, 1);
}
