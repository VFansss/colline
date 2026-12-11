import { createSpiderPrng } from '../../core/spider';
import { strokeCardRoundedBorder } from '../solitaire';

export const SPIDER_FELT_BASE_HEX = '#00883D';

/**
 * Generates a deterministic 64x64 seamless felt stipple tile matching the classic
 * green texture palette (#006633, #009933, #006666, #009966 -> avg rgb(0, 136, 61)).
 */
export function createSpiderFeltPattern(
  ctx: CanvasRenderingContext2D,
): CanvasPattern | null {
  const size = 64;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) {
    return null;
  }

  const img = tctx.createImageData(size, size);
  const data = img.data;
  const rng = createSpiderPrng(0x53504944);

  for (let i = 0; i < data.length; i += 4) {
    const r = rng.nextUint32();
    const g = (r & 0xff) < 170 ? 153 : 102;
    const b = ((r >>> 8) & 0xff) < 50 ? 102 : 51;
    data[i] = 0;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }

  tctx.putImageData(img, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

export function drawEmptyColumnOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color = '#F8F8F8',
): void {
  ctx.save();
  ctx.translate(x, y);
  strokeCardRoundedBorder(ctx, color);
  ctx.restore();
}
