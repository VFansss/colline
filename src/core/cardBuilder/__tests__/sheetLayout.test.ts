import { describe, expect, it } from 'vitest';
import {
  BACK_FRAMED_ART_RECT,
  DECK_CARD_H,
  DECK_CARD_W,
  DECK_FOOTER_Y,
  DECK_SHEET_BACK_IDS,
  DECK_SHEET_HEIGHT,
  DECK_SHEET_SEAL_COL,
  DECK_SHEET_SEAL_ROW,
  DECK_SHEET_WIDTH,
  DECK_SWATCH_GAP,
  DECK_SWATCH_H,
  DECK_SWATCH_RGBS,
  DECK_SWATCH_START_X,
  DECK_SWATCH_W,
  DECK_SWATCH_Y,
  DECK_TITLE_FIDUCIAL_POINT,
  DECK_TITLE_FIDUCIAL_RGB,
  FACE_FRAMED_ART_RECT,
  FULL_BLEED_ART_RECT,
  clampCropTransform,
  cloneCardStyleForSlot,
  computeCropDrawRect,
  createCopiedCardStyle,
  detectByorFileKind,
  getAllCardSlots,
  getArtRectForSlot,
  getCardSlotRect,
  getCardSlotRectById,
  isValidDeckSheetDimensions,
  sanitizeDeckFileName,
  validateDeckSheetSignature,
  type RgbTriplet,
} from '../index';

describe('cardBuilder sheetLayout', () => {
  it('defines 64 unique non-overlapping card slots inside the felt area above footer', () => {
    const slots = getAllCardSlots();
    expect(slots).toHaveLength(64);

    const seenIds = new Set<number>();
    const rects = slots.map((slot) => {
      expect(seenIds.has(slot.id)).toBe(false);
      seenIds.add(slot.id);
      const rect = getCardSlotRect(slot.col, slot.row);
      expect(Number.isInteger(rect.x)).toBe(true);
      expect(Number.isInteger(rect.y)).toBe(true);
      expect(rect.w).toBe(DECK_CARD_W);
      expect(rect.h).toBe(DECK_CARD_H);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(34);
      expect(rect.x + rect.w).toBeLessThanOrEqual(DECK_SHEET_WIDTH);
      expect(rect.y + rect.h).toBeLessThan(DECK_FOOTER_Y);
      expect(getCardSlotRectById(slot.id)).toEqual(rect);
      return rect;
    });

    for (let id = 1; id <= 52; id++) {
      expect(seenIds.has(id)).toBe(true);
    }
    for (const backId of DECK_SHEET_BACK_IDS) {
      expect(seenIds.has(backId)).toBe(true);
    }
    expect(getCardSlotRectById(53)).toBeNull();

    // Ensure no two slots overlap and seal slot is distinct
    const sealRect = getCardSlotRect(DECK_SHEET_SEAL_COL, DECK_SHEET_SEAL_ROW);
    for (let i = 0; i < rects.length; i++) {
      const a = rects[i]!;
      expect(
        a.x + a.w <= sealRect.x ||
          sealRect.x + sealRect.w <= a.x ||
          a.y + a.h <= sealRect.y ||
          sealRect.y + sealRect.h <= a.y,
      ).toBe(true);
      for (let j = i + 1; j < rects.length; j++) {
        const b = rects[j]!;
        const disjoint =
          a.x + a.w <= b.x ||
          b.x + b.w <= a.x ||
          a.y + a.h <= b.y ||
          b.y + b.h <= a.y;
        expect(disjoint).toBe(true);
      }
    }
  });

  it('returns proper inner art rectangles for framed and full modes', () => {
    expect(getArtRectForSlot('face', 'framed')).toEqual(FACE_FRAMED_ART_RECT);
    expect(getArtRectForSlot('back', 'framed')).toEqual(BACK_FRAMED_ART_RECT);
    expect(getArtRectForSlot('face', 'full')).toEqual(FULL_BLEED_ART_RECT);
    expect(getArtRectForSlot('back', 'full')).toEqual(FULL_BLEED_ART_RECT);
  });

  it('computes cover-fit crop rectangles within bounds for landscape, portrait, and square sources', () => {
    const cases: Array<{ srcW: number; srcH: number; dstW: number; dstH: number }> = [
      { srcW: 1600, srcH: 900, dstW: 45, dstH: 72 },
      { srcW: 600, srcH: 1200, dstW: 45, dstH: 72 },
      { srcW: 500, srcH: 500, dstW: 69, dstH: 94 },
    ];

    for (const c of cases) {
      for (const zoom of [1, 2, 4]) {
        for (const offsetX of [-1, 0, 1]) {
          for (const offsetY of [-1, 0, 1]) {
            const rect = computeCropDrawRect(c.srcW, c.srcH, c.dstW, c.dstH, {
              zoom,
              offsetX,
              offsetY,
            });
            expect(rect.sx).toBeGreaterThanOrEqual(0);
            expect(rect.sy).toBeGreaterThanOrEqual(0);
            expect(rect.sw).toBeGreaterThan(0);
            expect(rect.sh).toBeGreaterThan(0);
            expect(rect.sx + rect.sw).toBeLessThanOrEqual(c.srcW + 1e-6);
            expect(rect.sy + rect.sh).toBeLessThanOrEqual(c.srcH + 1e-6);
            expect(rect.sw / rect.sh).toBeCloseTo(c.dstW / c.dstH, 5);
          }
        }
      }
    }

    expect(
      clampCropTransform({ zoom: 99, offsetX: -5, offsetY: Number.NaN }),
    ).toEqual({
      zoom: 4,
      offsetX: -1,
      offsetY: 0,
    });
  });

  it('validates CollineOS deck sheet signature fiducials with tolerance for JPEG compression', () => {
    const swatchY = DECK_SWATCH_Y + Math.floor(DECK_SWATCH_H / 2);
    const swatchXs = DECK_SWATCH_RGBS.map(
      (_, i) =>
        DECK_SWATCH_START_X +
        i * (DECK_SWATCH_W + DECK_SWATCH_GAP) +
        Math.floor(DECK_SWATCH_W / 2),
    );

    const exactSample = (x: number, y: number): RgbTriplet => {
      if (
        x === DECK_TITLE_FIDUCIAL_POINT.x &&
        y === DECK_TITLE_FIDUCIAL_POINT.y
      ) {
        return DECK_TITLE_FIDUCIAL_RGB;
      }
      if (y === swatchY) {
        const idx = swatchXs.indexOf(x);
        if (idx !== -1) {
          return DECK_SWATCH_RGBS[idx]!;
        }
      }
      return [0, 128, 0];
    };

    expect(validateDeckSheetSignature(exactSample)).toBe(true);

    // JPEG compression noise up to ±25 per channel
    const noisySample = (x: number, y: number): RgbTriplet => {
      const [r, g, b] = exactSample(x, y);
      return [
        Math.min(255, r + 20),
        Math.max(0, g - 25),
        Math.min(255, b + 15),
      ];
    };
    expect(validateDeckSheetSignature(noisySample)).toBe(true);

    // Random / uniform green image fails
    expect(validateDeckSheetSignature(() => [0, 128, 0])).toBe(false);
  });

  it('validates deck sheet dimensions accurately', () => {
    expect(isValidDeckSheetDimensions(DECK_SHEET_WIDTH, DECK_SHEET_HEIGHT)).toBe(
      true,
    );
    expect(isValidDeckSheetDimensions(800, 503)).toBe(true);
    expect(isValidDeckSheetDimensions(100, 100)).toBe(false);
    expect(isValidDeckSheetDimensions(1000, 1000)).toBe(false);
    expect(isValidDeckSheetDimensions(0, 636)).toBe(false);
  });

  it('detects PE, PNG, JPEG, WebP and rejects unknown buffers', () => {
    expect(detectByorFileKind(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBe(
      'pe',
    );
    expect(
      detectByorFileKind(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe('image');
    expect(detectByorFileKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      'image',
    );
    expect(
      detectByorFileKind(
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
        ]),
      ),
    ).toBe('image');
    expect(detectByorFileKind(new Uint8Array([0x00, 0x01, 0x02]))).toBe(
      'unknown',
    );
    expect(detectByorFileKind(new Uint8Array([]))).toBe('unknown');
  });

  it('sanitizes deck export filenames cleanly', () => {
    expect(sanitizeDeckFileName('Mazzo Meme!!')).toBe('mazzo-meme.png');
    expect(sanitizeDeckFileName('  Custom_Deck.PNG  ')).toBe('custom_deck.png');
    expect(sanitizeDeckFileName('   ...   ')).toBe('colline-deck.png');
    expect(sanitizeDeckFileName('')).toBe('colline-deck.png');
  });

  it('creates and clones card styles independently with clamped crops and identical draw rects', () => {
    const sharedSource = { tag: 'king-photo' };
    const sourceCrop = { zoom: 99, offsetX: -2.5, offsetY: 0.4 };
    const copied = createCopiedCardStyle(39, {
      source: sharedSource,
      mode: 'framed',
      crop: sourceCrop,
    });

    expect(copied.sourceSlotId).toBe(39);
    expect(copied.source).toBe(sharedSource);
    expect(copied.mode).toBe('framed');
    expect(copied.crop).toEqual({ zoom: 4, offsetX: -1, offsetY: 0.4 });
    expect(copied.crop).not.toBe(sourceCrop);

    const pastedA = cloneCardStyleForSlot(copied);
    const pastedB = cloneCardStyleForSlot(copied);

    expect(pastedA.source).toBe(sharedSource);
    expect(pastedB.source).toBe(sharedSource);
    expect(pastedA.mode).toBe('framed');
    expect(pastedB.mode).toBe('framed');
    expect(pastedA.crop).toEqual(copied.crop);
    expect(pastedA.crop).not.toBe(copied.crop);
    expect(pastedB.crop).not.toBe(pastedA.crop);

    // Mutating one pasted crop object must not affect the copied snapshot or sibling copies
    (pastedA.crop as { zoom: number; offsetX: number }).zoom = 1.25;
    (pastedA.crop as { zoom: number; offsetX: number }).offsetX = 0.8;
    expect(copied.crop).toEqual({ zoom: 4, offsetX: -1, offsetY: 0.4 });
    expect(pastedB.crop).toEqual({ zoom: 4, offsetX: -1, offsetY: 0.4 });

    // Two distinct face slots sharing the cloned style yield identical source crop rectangles
    const artRectA = getArtRectForSlot('face', pastedA.mode);
    const artRectB = getArtRectForSlot('face', pastedB.mode);
    const drawRectCopied = computeCropDrawRect(
      1280,
      960,
      artRectA.w,
      artRectA.h,
      copied.crop,
    );
    const drawRectCloned = computeCropDrawRect(
      1280,
      960,
      artRectB.w,
      artRectB.h,
      pastedB.crop,
    );
    expect(drawRectCloned).toEqual(drawRectCopied);
  });
});
