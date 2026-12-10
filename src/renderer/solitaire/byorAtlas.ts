import type { DecodedBitmap, ParsedCardsLibrary } from '../../pe';
import {
  BACK_ORDER,
  CARD_H,
  CARD_W,
  applyCardCornerMaskToImageData,
  createOffscreenCardCanvas,
  type CardAtlas,
} from './atlas';
import { createDefaultCardAtlas } from './defaultDeck';

function decodedBitmapToCardCanvas(bmp: DecodedBitmap): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = bmp.width;
  srcCanvas.height = bmp.height;
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) {
    throw new Error('Could not create source canvas for BYOR bitmap');
  }

  const imgData = new ImageData(
    new Uint8ClampedArray(bmp.rgba),
    bmp.width,
    bmp.height,
  );
  sctx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(srcCanvas, 0, 0, CARD_W, CARD_H);

  const masked = ctx.getImageData(0, 0, CARD_W, CARD_H);
  applyCardCornerMaskToImageData(masked);
  ctx.putImageData(masked, 0, 0);
  return canvas;
}

export function createByorCardAtlas(
  parsed: ParsedCardsLibrary,
  fallback?: CardAtlas,
): CardAtlas {
  const base = fallback ?? createDefaultCardAtlas();

  const faces = new Map<number, HTMLCanvasElement>();
  for (let id = 1; id <= 52; id++) {
    const bmp = parsed.faces.get(id);
    if (bmp) {
      faces.set(id, decodedBitmapToCardCanvas(bmp));
    } else {
      const def = base.faces.get(id);
      if (def) faces.set(id, def);
    }
  }

  const backs = new Map<number, HTMLCanvasElement>();
  for (const backId of BACK_ORDER) {
    const bmp = parsed.backs.get(backId);
    if (bmp) {
      backs.set(backId, decodedBitmapToCardCanvas(bmp));
    } else {
      const def = base.backs.get(backId);
      if (def) backs.set(backId, def);
    }
  }

  return {
    faces,
    backs,
    emptyFoundation: base.emptyFoundation,
    emptyStockRecycle: base.emptyStockRecycle,
    emptyStockBlocked: base.emptyStockBlocked,
    isCustom: true,
  };
}
