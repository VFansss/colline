import {
  clampCropTransform,
  cloneCardStyleForSlot,
  createCopiedCardStyle,
  DECK_CARD_H,
  DECK_CARD_W,
  DECK_SHEET_BACK_IDS,
  DEFAULT_CROP_TRANSFORM,
  getAllCardSlots,
  type CardCropTransform,
  type CardFrameMode,
  type CardSlotDescriptor,
  type CopiedCardStyle,
} from '../../core/cardBuilder';
import type { ParsedCardsLibrary } from '../../pe';
import { getSharedDefaultCardAtlas, type CardAtlas } from '../solitaire';
import { composeCardCanvas, type SourceCardImage } from './cardComposer';
import type { CropControllerState } from './cropController';

export interface SlotEditEntry {
  source: SourceCardImage;
  mode: CardFrameMode;
  crop: CardCropTransform;
}

export interface SlotEditorSummary {
  readonly customCount: number;
  readonly activeHasCustom: boolean;
  readonly activeMode: CardFrameMode;
  readonly activeZoom: number;
  readonly copiedSourceSlotId: number | null;
}

function bitmapToExactSourceCanvas(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): HTMLCanvasElement {
  const full = document.createElement('canvas');
  full.width = width;
  full.height = height;
  const fctx = full.getContext('2d');
  if (fctx) {
    fctx.putImageData(
      new ImageData(new Uint8ClampedArray(rgba), width, height),
      0,
      0,
    );
  }

  // Trim the 1px outer card border when 71x96 so full-bleed re-export matches 69x94 1:1
  if (width === DECK_CARD_W && height === DECK_CARD_H) {
    const inner = document.createElement('canvas');
    inner.width = DECK_CARD_W - 2;
    inner.height = DECK_CARD_H - 2;
    const ictx = inner.getContext('2d');
    if (ictx) {
      ictx.imageSmoothingEnabled = false;
      ictx.drawImage(
        full,
        1,
        1,
        DECK_CARD_W - 2,
        DECK_CARD_H - 2,
        0,
        0,
        DECK_CARD_W - 2,
        DECK_CARD_H - 2,
      );
    }
    return inner;
  }
  return full;
}

/**
 * Non-reactive imperative store holding custom card source images, crop states,
 * and pre-composed 71x96 card canvases outside Svelte's proxy runtime.
 */
export class CardDeckDraftStore {
  readonly defaultAtlas: CardAtlas = getSharedDefaultCardAtlas(false);
  readonly allSlots: readonly CardSlotDescriptor[] = getAllCardSlots();
  private readonly slotById = new Map<number, CardSlotDescriptor>(
    this.allSlots.map((slot) => [slot.id, slot]),
  );
  private readonly entries = new Map<number, SlotEditEntry>();
  private readonly sprites = new Map<number, HTMLCanvasElement>();
  private copiedStyle: CopiedCardStyle<SourceCardImage> | null = null;

  getSlot(slotId: number): CardSlotDescriptor {
    return this.slotById.get(slotId) ?? this.allSlots[0]!;
  }

  getSlotIndex(slotId: number): number {
    return Math.max(
      0,
      this.allSlots.findIndex((s) => s.id === slotId),
    );
  }

  isCustomized(slotId: number): boolean {
    return this.entries.has(slotId);
  }

  getCustomCount(): number {
    return this.entries.size;
  }

  getSprite(slotId: number): HTMLCanvasElement | undefined {
    const custom = this.sprites.get(slotId);
    if (custom) {
      return custom;
    }
    const slot = this.slotById.get(slotId);
    if (!slot) {
      return undefined;
    }
    return slot.kind === 'face'
      ? this.defaultAtlas.faces.get(slotId)
      : this.defaultAtlas.backs.get(slotId);
  }

  getSummary(selectedSlotId: number): SlotEditorSummary {
    const entry = this.entries.get(selectedSlotId);
    return {
      customCount: this.entries.size,
      activeHasCustom: Boolean(entry),
      activeMode: entry?.mode ?? 'framed',
      activeZoom: entry?.crop.zoom ?? 1,
      copiedSourceSlotId: this.copiedStyle?.sourceSlotId ?? null,
    };
  }

  getCopiedStyleSourceId(): number | null {
    return this.copiedStyle?.sourceSlotId ?? null;
  }

  copySlotStyle(slotId: number): boolean {
    const entry = this.entries.get(slotId);
    if (!entry) {
      return false;
    }
    this.copiedStyle = createCopiedCardStyle(slotId, entry);
    return true;
  }

  pasteSlotStyle(targetSlotId: number): boolean {
    if (!this.copiedStyle || !this.slotById.has(targetSlotId)) {
      return false;
    }
    const cloned = cloneCardStyleForSlot(this.copiedStyle);
    this.entries.set(targetSlotId, {
      source: cloned.source,
      mode: cloned.mode,
      crop: cloned.crop,
    });
    this.recomposeSlot(targetSlotId);
    return true;
  }

  getControllerState(slotId: number): CropControllerState {
    const slot = this.getSlot(slotId);
    const entry = this.entries.get(slot.id);
    return {
      slot,
      sourceImage: entry?.source ?? null,
      mode: entry?.mode ?? 'framed',
      crop: entry?.crop ?? DEFAULT_CROP_TRANSFORM,
    };
  }

  private recomposeSlot(slotId: number): void {
    const slot = this.slotById.get(slotId);
    if (!slot) return;
    const entry = this.entries.get(slotId);
    if (!entry) {
      this.sprites.delete(slotId);
      return;
    }
    this.sprites.set(
      slotId,
      composeCardCanvas(
        slot,
        entry.source,
        entry.mode,
        entry.crop,
        this.defaultAtlas,
      ),
    );
  }

  setSlotImage(
    slotId: number,
    source: SourceCardImage,
    defaultMode?: CardFrameMode,
  ): void {
    const slot = this.slotById.get(slotId);
    if (!slot) return;
    const existing = this.entries.get(slotId);
    const mode: CardFrameMode =
      defaultMode ?? existing?.mode ?? (slot.kind === 'back' ? 'full' : 'framed');
    this.entries.set(slotId, {
      source,
      mode,
      crop: { ...DEFAULT_CROP_TRANSFORM },
    });
    this.recomposeSlot(slotId);
  }

  setSlotCrop(slotId: number, crop: CardCropTransform, recompose = true): number {
    const entry = this.entries.get(slotId);
    if (!entry) return 1;
    entry.crop = clampCropTransform(crop);
    if (recompose) {
      this.recomposeSlot(slotId);
    }
    return entry.crop.zoom;
  }

  setSlotZoomPreview(slotId: number, zoom: number): boolean {
    const entry = this.entries.get(slotId);
    if (!entry || !Number.isFinite(zoom)) return false;
    entry.crop = clampCropTransform({ ...entry.crop, zoom });
    return true;
  }

  commitSlotSprite(slotId: number): void {
    if (this.entries.has(slotId)) {
      this.recomposeSlot(slotId);
    }
  }

  setSlotMode(slotId: number, mode: CardFrameMode): void {
    const entry = this.entries.get(slotId);
    if (!entry) return;
    entry.mode = mode;
    this.recomposeSlot(slotId);
  }

  resetSlotCrop(slotId: number): void {
    const entry = this.entries.get(slotId);
    if (!entry) return;
    entry.crop = { ...DEFAULT_CROP_TRANSFORM };
    this.recomposeSlot(slotId);
  }

  applyBackToAll(sourceBackId: number): boolean {
    const slot = this.slotById.get(sourceBackId);
    const entry = this.entries.get(sourceBackId);
    if (!slot || slot.kind !== 'back' || !entry) {
      return false;
    }
    for (const backId of DECK_SHEET_BACK_IDS) {
      this.entries.set(backId, {
        source: entry.source,
        mode: entry.mode,
        crop: { ...entry.crop },
      });
      this.recomposeSlot(backId);
    }
    return true;
  }

  resetSlot(slotId: number): void {
    this.entries.delete(slotId);
    this.sprites.delete(slotId);
  }

  resetAll(): void {
    this.entries.clear();
    this.sprites.clear();
    this.copiedStyle = null;
  }

  importLibrary(parsed: ParsedCardsLibrary): void {
    this.entries.clear();
    this.sprites.clear();
    this.copiedStyle = null;

    for (const slot of this.allSlots) {
      const bmp =
        slot.kind === 'face'
          ? parsed.faces.get(slot.id)
          : parsed.backs.get(slot.id);
      if (!bmp) continue;
      const srcCanvas = bitmapToExactSourceCanvas(
        bmp.rgba,
        bmp.width,
        bmp.height,
      );
      this.entries.set(slot.id, {
        source: srcCanvas,
        mode: 'full',
        crop: { ...DEFAULT_CROP_TRANSFORM },
      });
      this.recomposeSlot(slot.id);
    }
  }

  buildExportSpriteMap(): Map<number, HTMLCanvasElement> {
    const exportMap = new Map<number, HTMLCanvasElement>();
    for (const slot of this.allSlots) {
      const sprite = this.getSprite(slot.id);
      if (sprite) {
        exportMap.set(slot.id, sprite);
      }
    }
    return exportMap;
  }
}
