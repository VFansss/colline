import type { Rank, Suit } from '../solitaire';
import type {
  ByorFileKind,
  CardCropTransform,
  CardFrameMode,
  CardSlotDescriptor,
  CardSlotKind,
  CardSlotStyle,
  CopiedCardStyle,
  PixelRect,
  SourceCropRect,
} from './types';

export const DECK_CARD_W = 71;
export const DECK_CARD_H = 96;

export const DECK_GRID_COLS = 13;
export const DECK_GRID_ROWS = 5;
export const DECK_CELL_GAP_X = 4;
export const DECK_CELL_GAP_Y = 5;
export const DECK_GRID_ORIGIN_X = 20;
export const DECK_GRID_ORIGIN_Y = 48;

export const DECK_SHEET_WIDTH =
  DECK_GRID_ORIGIN_X * 2 +
  DECK_GRID_COLS * DECK_CARD_W +
  (DECK_GRID_COLS - 1) * DECK_CELL_GAP_X; // 1011
export const DECK_SHEET_HEIGHT = 636;

export const DECK_SHEET_BACK_IDS = [
  54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65,
] as const;

export const DECK_SHEET_SEAL_COL = 12;
export const DECK_SHEET_SEAL_ROW = 4;

export const FACE_FRAMED_ART_RECT: PixelRect = { x: 13, y: 12, w: 45, h: 72 };
export const BACK_FRAMED_ART_RECT: PixelRect = { x: 4, y: 4, w: 63, h: 88 };
export const FULL_BLEED_ART_RECT: PixelRect = { x: 1, y: 1, w: 69, h: 94 };

export const DECK_FOOTER_Y = 562;
export const DECK_FOOTER_H = 68;
export const DECK_SWATCH_Y = 610;
export const DECK_SWATCH_H = 6;
export const DECK_SWATCH_W = 28;
export const DECK_SWATCH_GAP = 4;
export const DECK_SWATCH_START_X = 84;

export type RgbTriplet = readonly [number, number, number];

export const DECK_TITLE_FIDUCIAL_POINT = { x: 18, y: 18 } as const;
export const DECK_TITLE_FIDUCIAL_RGB: RgbTriplet = [10, 36, 106];

export const DECK_SWATCH_RGBS: readonly RgbTriplet[] = [
  [56, 144, 216], // #3890D8
  [255, 224, 64], // #FFE040
  [46, 168, 56], // #2EA838
  [212, 208, 200], // #D4D0C8
];

export const DEFAULT_CROP_TRANSFORM: CardCropTransform = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const DEFAULT_SIGNATURE_TOLERANCE = 48;

const ALL_SLOTS: readonly CardSlotDescriptor[] = buildAllCardSlots();

function buildAllCardSlots(): CardSlotDescriptor[] {
  const slots: CardSlotDescriptor[] = [];
  for (let row = 0; row < 4; row++) {
    const suit = row as Suit;
    for (let col = 0; col < 13; col++) {
      const rank = (col + 1) as Rank;
      slots.push({
        id: suit * 13 + rank,
        kind: 'face',
        suit,
        rank,
        col,
        row,
      });
    }
  }
  for (let col = 0; col < DECK_SHEET_BACK_IDS.length; col++) {
    slots.push({
      id: DECK_SHEET_BACK_IDS[col]!,
      kind: 'back',
      col,
      row: 4,
    });
  }
  return slots;
}

export function getAllCardSlots(): readonly CardSlotDescriptor[] {
  return ALL_SLOTS;
}

export function getCardSlotRect(col: number, row: number): PixelRect {
  return {
    x: DECK_GRID_ORIGIN_X + col * (DECK_CARD_W + DECK_CELL_GAP_X),
    y: DECK_GRID_ORIGIN_Y + row * (DECK_CARD_H + DECK_CELL_GAP_Y),
    w: DECK_CARD_W,
    h: DECK_CARD_H,
  };
}

export function getCardSlotRectById(id: number): PixelRect | null {
  const slot = ALL_SLOTS.find((entry) => entry.id === id);
  if (!slot) {
    return null;
  }
  return getCardSlotRect(slot.col, slot.row);
}

export function getArtRectForSlot(
  kind: CardSlotKind,
  mode: CardFrameMode,
): PixelRect {
  if (mode === 'full') {
    return FULL_BLEED_ART_RECT;
  }
  return kind === 'face' ? FACE_FRAMED_ART_RECT : BACK_FRAMED_ART_RECT;
}

function clampFinite(value: number | undefined, min: number, max: number, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function clampCropTransform(
  crop: Partial<CardCropTransform>,
): CardCropTransform {
  return {
    zoom: clampFinite(crop.zoom, MIN_ZOOM, MAX_ZOOM, DEFAULT_CROP_TRANSFORM.zoom),
    offsetX: clampFinite(crop.offsetX, -1, 1, DEFAULT_CROP_TRANSFORM.offsetX),
    offsetY: clampFinite(crop.offsetY, -1, 1, DEFAULT_CROP_TRANSFORM.offsetY),
  };
}

export function createCopiedCardStyle<TSource>(
  sourceSlotId: number,
  style: CardSlotStyle<TSource>,
): CopiedCardStyle<TSource> {
  return {
    sourceSlotId,
    source: style.source,
    mode: style.mode,
    crop: clampCropTransform(style.crop),
  };
}

export function cloneCardStyleForSlot<TSource>(
  copied: CopiedCardStyle<TSource>,
): CardSlotStyle<TSource> {
  return {
    source: copied.source,
    mode: copied.mode,
    crop: clampCropTransform(copied.crop),
  };
}

export function computeCropDrawRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  crop: CardCropTransform,
): SourceCropRect {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return {
      sx: 0,
      sy: 0,
      sw: Math.max(1, srcW),
      sh: Math.max(1, srcH),
    };
  }

  const safe = clampCropTransform(crop);
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  let baseSw: number;
  let baseSh: number;
  if (srcRatio > dstRatio) {
    baseSh = srcH;
    baseSw = srcH * dstRatio;
  } else {
    baseSw = srcW;
    baseSh = srcW / dstRatio;
  }

  const sw = Math.min(srcW, baseSw / safe.zoom);
  const sh = Math.min(srcH, baseSh / safe.zoom);
  const slackX = Math.max(0, srcW - sw);
  const slackY = Math.max(0, srcH - sh);

  const sx = Math.min(slackX, Math.max(0, (slackX / 2) * (1 - safe.offsetX)));
  const sy = Math.min(slackY, Math.max(0, (slackY / 2) * (1 - safe.offsetY)));

  return { sx, sy, sw, sh };
}

export function isValidDeckSheetDimensions(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  if (width === DECK_SHEET_WIDTH && height === DECK_SHEET_HEIGHT) {
    return true;
  }
  if (width < 500 || height < 310) {
    return false;
  }
  const expectedRatio = DECK_SHEET_WIDTH / DECK_SHEET_HEIGHT;
  return Math.abs(width / height - expectedRatio) <= 0.025;
}

function rgbWithinTolerance(
  actual: RgbTriplet,
  expected: RgbTriplet,
  tolerance: number,
): boolean {
  return (
    Math.abs(actual[0] - expected[0]) <= tolerance &&
    Math.abs(actual[1] - expected[1]) <= tolerance &&
    Math.abs(actual[2] - expected[2]) <= tolerance
  );
}

export function validateDeckSheetSignature(
  sampleRgb: (x: number, y: number) => RgbTriplet,
  tolerance = DEFAULT_SIGNATURE_TOLERANCE,
): boolean {
  const titleActual = sampleRgb(
    DECK_TITLE_FIDUCIAL_POINT.x,
    DECK_TITLE_FIDUCIAL_POINT.y,
  );
  if (!rgbWithinTolerance(titleActual, DECK_TITLE_FIDUCIAL_RGB, tolerance)) {
    return false;
  }

  const swatchCenterY = DECK_SWATCH_Y + Math.floor(DECK_SWATCH_H / 2);
  for (let i = 0; i < DECK_SWATCH_RGBS.length; i++) {
    const swatchCenterX =
      DECK_SWATCH_START_X +
      i * (DECK_SWATCH_W + DECK_SWATCH_GAP) +
      Math.floor(DECK_SWATCH_W / 2);
    const actual = sampleRgb(swatchCenterX, swatchCenterY);
    if (!rgbWithinTolerance(actual, DECK_SWATCH_RGBS[i]!, tolerance)) {
      return false;
    }
  }

  return true;
}

export function detectByorFileKind(bytes: Uint8Array): ByorFileKind {
  if (bytes.byteLength >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return 'pe';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image';
  }
  // JPEG: FF D8 FF
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'image';
  }
  // WebP: RIFF....WEBP
  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image';
  }
  return 'unknown';
}

export function sanitizeDeckFileName(name: string): string {
  const stripped = name
    .trim()
    .replace(/\.png$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const base = stripped.length > 0 ? stripped : 'colline-deck';
  return `${base}.png`;
}
