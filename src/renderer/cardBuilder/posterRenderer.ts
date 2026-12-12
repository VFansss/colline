import collineLogoSvg from '../../../media/logo.svg?raw';
import {
  DECK_CARD_H,
  DECK_CARD_W,
  DECK_FOOTER_H,
  DECK_FOOTER_Y,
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
  getAllCardSlots,
  getCardSlotRect,
} from '../../core/cardBuilder';
import { clearCardCorners, strokeCardRoundedBorder } from '../solitaire';

export interface DeckPosterOptions {
  readonly deckTitle: string;
  readonly customCount: number;
  readonly cardsSummary: string;
  readonly dropHint: string;
}

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function loadCollineLogoImage(): Promise<HTMLImageElement | null> {
  if (cachedLogoPromise) {
    return cachedLogoPromise;
  }
  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(collineLogoSvg)}`;
  });
  return cachedLogoPromise;
}

function drawTitleMiniEmblem(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(ox, oy, 16, 16);
  ctx.fillStyle = '#3890D8';
  ctx.fillRect(ox + 1, oy + 1, 14, 14);
  ctx.fillStyle = '#FFE040';
  ctx.fillRect(ox + 10, oy + 3, 2, 2);
  ctx.fillStyle = '#2EA838';
  ctx.fillRect(ox + 8, oy + 7, 7, 8);
  ctx.fillRect(ox + 5, oy + 9, 3, 6);
  ctx.fillStyle = '#1E7E28';
  ctx.fillRect(ox + 1, oy + 9, 7, 6);
  ctx.fillRect(ox + 8, oy + 11, 7, 4);
  ctx.fillStyle = '#58D050';
  ctx.fillRect(ox + 1, oy + 9, 4, 1);
  ctx.fillRect(ox + 5, oy + 10, 3, 1);
}

function drawWinButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  glyph: 'min' | 'max' | 'close',
): void {
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y, 1, h);
  ctx.fillStyle = '#404040';
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x + w - 1, y, 1, h);
  ctx.fillStyle = '#808080';
  ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
  ctx.fillRect(x + w - 2, y + 1, 1, h - 2);

  ctx.fillStyle = '#000000';
  if (glyph === 'min') {
    ctx.fillRect(x + 4, y + h - 5, 7, 2);
  } else if (glyph === 'max') {
    ctx.fillRect(x + 4, y + 3, 9, 2);
    ctx.fillRect(x + 4, y + 5, 1, 6);
    ctx.fillRect(x + 12, y + 5, 1, 6);
    ctx.fillRect(x + 4, y + 11, 9, 1);
  } else {
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(x + 4 + i, y + 4 + i, 2, 1);
      ctx.fillRect(x + 10 - i, y + 4 + i, 2, 1);
    }
  }
}

function drawCollineLogoProceduralFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
  ctx.fillStyle = '#3890D8';
  ctx.fillRect(x + 5, y + 5, size - 10, size - 10);
  ctx.fillStyle = '#FFE040';
  ctx.fillRect(x + size - 18, y + 10, 8, 8);
  ctx.fillStyle = '#2EA838';
  ctx.fillRect(x + 5, y + Math.floor(size * 0.56), size - 10, Math.floor(size * 0.34));
  ctx.fillStyle = '#1E7E28';
  ctx.fillRect(x + 5, y + Math.floor(size * 0.68), size - 10, Math.floor(size * 0.22));
}

function drawCollectorSealCard(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
): void {
  const sealRect = getCardSlotRect(DECK_SHEET_SEAL_COL, DECK_SHEET_SEAL_ROW);
  const sealCanvas = document.createElement('canvas');
  sealCanvas.width = DECK_CARD_W;
  sealCanvas.height = DECK_CARD_H;
  const sctx = sealCanvas.getContext('2d');
  if (!sctx) return;

  sctx.fillStyle = '#005A5A';
  sctx.fillRect(0, 0, DECK_CARD_W, DECK_CARD_H);

  sctx.fillStyle = '#D4D0C8';
  sctx.fillRect(3, 3, DECK_CARD_W - 6, DECK_CARD_H - 6);
  sctx.fillStyle = '#006E6E';
  sctx.fillRect(5, 5, DECK_CARD_W - 10, DECK_CARD_H - 10);

  if (logoImg) {
    sctx.drawImage(logoImg, 16, 12, 39, 39);
  } else {
    drawCollineLogoProceduralFallback(sctx, 16, 12, 39);
  }

  sctx.fillStyle = '#FFFFFF';
  sctx.font = '700 10px Tahoma, Arial, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'alphabetic';
  sctx.fillText('CollineOS', Math.floor(DECK_CARD_W / 2), 68);

  sctx.fillStyle = '#B8E4E4';
  sctx.font = '700 9px Tahoma, Arial, sans-serif';
  sctx.fillText('52 + 12', Math.floor(DECK_CARD_W / 2), 82);

  sctx.imageSmoothingEnabled = false;
  strokeCardRoundedBorder(sctx, '#000000');
  clearCardCorners(sctx);

  // Drop shadow outside card rect
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(sealRect.x + 2, sealRect.y + 2, DECK_CARD_W, DECK_CARD_H);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sealCanvas, sealRect.x, sealRect.y);
}

/**
 * Renders the 1011x636 CollineOS Deck Sheet PNG poster containing all 52 faces,
 * 12 card backs, collector seal, and branded CollineOS signature footer.
 */
export async function renderDeckSheetPoster(
  cardsById: ReadonlyMap<number, HTMLCanvasElement>,
  options: DeckPosterOptions,
): Promise<HTMLCanvasElement> {
  const logoImg = await loadCollineLogoImage();

  const canvas = document.createElement('canvas');
  canvas.width = DECK_SHEET_WIDTH;
  canvas.height = DECK_SHEET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossibile creare il canvas del poster mazzo.');
  }

  // Outer Win2k window frame (6px perimeter)
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(0, 0, DECK_SHEET_WIDTH, DECK_SHEET_HEIGHT);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, DECK_SHEET_WIDTH, 2);
  ctx.fillRect(0, 0, 2, DECK_SHEET_HEIGHT);
  ctx.fillStyle = '#DFDFDF';
  ctx.fillRect(2, 2, DECK_SHEET_WIDTH - 4, 1);
  ctx.fillRect(2, 2, 1, DECK_SHEET_HEIGHT - 4);
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, DECK_SHEET_HEIGHT - 2, DECK_SHEET_WIDTH, 2);
  ctx.fillRect(DECK_SHEET_WIDTH - 2, 0, 2, DECK_SHEET_HEIGHT);
  ctx.fillStyle = '#808080';
  ctx.fillRect(2, DECK_SHEET_HEIGHT - 3, DECK_SHEET_WIDTH - 4, 1);
  ctx.fillRect(DECK_SHEET_WIDTH - 3, 2, 1, DECK_SHEET_HEIGHT - 4);

  // Title bar (y = 6..32) — left 3% stays solid #0A246A so fiducial (18, 18) is exact
  const titleGrad = ctx.createLinearGradient(6, 0, DECK_SHEET_WIDTH - 6, 0);
  titleGrad.addColorStop(0, '#0A246A');
  titleGrad.addColorStop(0.03, '#0A246A');
  titleGrad.addColorStop(0.58, '#1E5CA8');
  titleGrad.addColorStop(1, '#A6CAF0');
  ctx.fillStyle = titleGrad;
  ctx.fillRect(6, 6, DECK_SHEET_WIDTH - 12, 26);

  drawTitleMiniEmblem(ctx, 22, 11);

  const cleanTitle = options.deckTitle.trim() || 'Custom Deck';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px Tahoma, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`CollineOS — ${cleanTitle}`, 44, 24, DECK_SHEET_WIDTH - 120);

  drawWinButton(ctx, DECK_SHEET_WIDTH - 65, 11, 17, 15, 'min');
  drawWinButton(ctx, DECK_SHEET_WIDTH - 46, 11, 17, 15, 'max');
  drawWinButton(ctx, DECK_SHEET_WIDTH - 27, 11, 17, 15, 'close');

  // Green felt showcase (y = 34..560)
  const feltGrad = ctx.createLinearGradient(0, 34, 0, 560);
  feltGrad.addColorStop(0, '#007A38');
  feltGrad.addColorStop(1, '#005A28');
  ctx.fillStyle = feltGrad;
  ctx.fillRect(6, 34, DECK_SHEET_WIDTH - 12, 526);

  // Sunken 1px felt border
  ctx.fillStyle = '#404040';
  ctx.fillRect(6, 34, DECK_SHEET_WIDTH - 12, 1);
  ctx.fillRect(6, 34, 1, 526);
  ctx.fillStyle = '#DFDFDF';
  ctx.fillRect(6, 559, DECK_SHEET_WIDTH - 12, 1);
  ctx.fillRect(DECK_SHEET_WIDTH - 7, 34, 1, 526);

  // Draw all 52 faces + 12 backs at 1:1 pixel fidelity
  for (const slot of getAllCardSlots()) {
    const sprite = cardsById.get(slot.id);
    if (!sprite) continue;
    const rect = getCardSlotRect(slot.col, slot.row);

    // Subtle offset shadow strictly outside top-left edge so card pixels stay untouched
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(rect.x + 2, rect.y + 2, rect.w, rect.h);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, rect.x, rect.y, rect.w, rect.h);
  }

  // Row 4, Col 12 collector seal
  drawCollectorSealCard(ctx, logoImg);

  // Divider between felt and CollineOS signature footer
  ctx.fillStyle = '#808080';
  ctx.fillRect(6, 560, DECK_SHEET_WIDTH - 12, 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(6, 561, DECK_SHEET_WIDTH - 12, 1);

  // Deep teal CollineOS signature footer (y = 562..630)
  const footerGrad = ctx.createLinearGradient(
    0,
    DECK_FOOTER_Y,
    0,
    DECK_FOOTER_Y + DECK_FOOTER_H,
  );
  footerGrad.addColorStop(0, '#006E6E');
  footerGrad.addColorStop(1, '#004A4A');
  ctx.fillStyle = footerGrad;
  ctx.fillRect(6, DECK_FOOTER_Y, DECK_SHEET_WIDTH - 12, DECK_FOOTER_H);

  // Left media/logo.svg emblem
  if (logoImg) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(22, 572, 52, 52);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logoImg, 20, 570, 52, 52);
    ctx.restore();
  } else {
    drawCollineLogoProceduralFallback(ctx, 20, 570, 52);
  }

  // CollineOS wordmark
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '800 26px Tahoma, "Segoe UI", Arial, sans-serif';
  const collineWidth = ctx.measureText('Colline').width;

  ctx.fillStyle = '#002E2E';
  ctx.fillText('Colline', 85, 600);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Colline', 84, 599);

  ctx.font = '400 26px Tahoma, "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#002E2E';
  ctx.fillText('OS', 85 + collineWidth, 600);
  ctx.fillStyle = '#D8E8FF';
  ctx.fillText('OS', 84 + collineWidth, 599);

  // 4-swatch CollineOS accent bar (also serves as compression-safe fiducial)
  for (let i = 0; i < DECK_SWATCH_RGBS.length; i++) {
    const [r, g, b] = DECK_SWATCH_RGBS[i]!;
    const sx = DECK_SWATCH_START_X + i * (DECK_SWATCH_W + DECK_SWATCH_GAP);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(sx, DECK_SWATCH_Y, DECK_SWATCH_W, DECK_SWATCH_H);
  }

  // Right-aligned deck metadata & sharing instructions
  const rightX = DECK_SHEET_WIDTH - 20;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#EFF9F9';
  ctx.font = '700 13px Tahoma, "Segoe UI", Arial, sans-serif';
  ctx.fillText(options.cardsSummary, rightX, 591, 560);

  ctx.fillStyle = '#B8E4E4';
  ctx.font = '400 11px Tahoma, "Segoe UI", Arial, sans-serif';
  ctx.fillText(options.dropHint, rightX, 613, 560);

  return canvas;
}

export function exportPosterAsPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Impossibile generare il file PNG del mazzo.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}
