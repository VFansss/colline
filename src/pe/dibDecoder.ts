export interface DecodedBitmap {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

const MAX_DIM = 2048;
const BI_RGB = 0;
const BI_RLE8 = 1;
const BI_RLE4 = 2;
const BI_BITFIELDS = 3;

function countTrailingZeros(v: number): number {
  let n = 0;
  let x = v >>> 0;
  if (x === 0) return 0;
  while ((x & 1) === 0) {
    n++;
    x >>>= 1;
  }
  return n;
}

function maskMaxValue(mask: number): number {
  const shift = countTrailingZeros(mask);
  return (mask >>> shift) >>> 0;
}

function extractMaskedChannel(val: number, mask: number): number {
  if (mask === 0) return 0;
  const shift = countTrailingZeros(mask);
  const maxVal = maskMaxValue(mask);
  const raw = ((val & mask) >>> shift) >>> 0;
  if (maxVal === 0) return 0;
  if (maxVal === 255) return raw;
  return Math.round((raw * 255) / maxVal);
}

function writeRgba(
  out: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  if (x < 0 || x >= width || y < 0 || y >= height) {
    return;
  }
  const idx = (y * width + x) * 4;
  out[idx] = r;
  out[idx + 1] = g;
  out[idx + 2] = b;
  out[idx + 3] = a;
}

/**
 * Safely decodes an RT_BITMAP DIB (headerless BITMAPINFO/COREHEADER + palette + pixels).
 */
export function decodeDib(dib: Uint8Array): DecodedBitmap {
  if (dib.byteLength < 12) {
    throw new Error('DIB troncato: intestazione mancante.');
  }
  const view = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const headerSize = view.getUint32(0, true);

  let width: number;
  let rawHeight: number;
  let planes: number;
  let bpp: number;
  let compression: number;
  let clrUsed: number;
  let paletteEntrySize: number;

  if (headerSize === 12) {
    width = view.getUint16(4, true);
    rawHeight = view.getInt16(6, true);
    planes = view.getUint16(8, true);
    bpp = view.getUint16(10, true);
    compression = BI_RGB;
    clrUsed = 0;
    paletteEntrySize = 3;
  } else if (headerSize >= 40 && headerSize <= dib.byteLength) {
    width = view.getInt32(4, true);
    rawHeight = view.getInt32(8, true);
    planes = view.getUint16(12, true);
    bpp = view.getUint16(14, true);
    compression = view.getUint32(16, true);
    clrUsed = view.getUint32(32, true);
    paletteEntrySize = 4;
  } else {
    throw new Error(`Dimensione intestazione DIB non valida (${headerSize}).`);
  }

  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;

  if (planes !== 1) {
    throw new Error(`Numero piani bitmap non supportato (${planes}).`);
  }
  if (width <= 0 || height <= 0 || width > MAX_DIM || height > MAX_DIM) {
    throw new Error(`Dimensioni bitmap fuori intervallo (${width}x${height}).`);
  }
  if (![1, 4, 8, 16, 24, 32].includes(bpp)) {
    throw new Error(`Profondità colore DIB non supportata (${bpp} bpp).`);
  }

  let rMask = 0x00ff0000;
  let gMask = 0x0000ff00;
  let bMask = 0x000000ff;
  let extraMaskBytes = 0;

  if (compression === BI_BITFIELDS) {
    if (bpp !== 16 && bpp !== 32) {
      throw new Error('BI_BITFIELDS è supportato solo per 16/32 bpp.');
    }
    const maskOffset = headerSize >= 52 ? 40 : headerSize;
    if (maskOffset + 12 > dib.byteLength) {
      throw new Error('Maschere BI_BITFIELDS fuori dai limiti.');
    }
    rMask = view.getUint32(maskOffset, true);
    gMask = view.getUint32(maskOffset + 4, true);
    bMask = view.getUint32(maskOffset + 8, true);
    if (headerSize === 40) {
      extraMaskBytes = 12;
    }
  } else if (bpp === 16) {
    // Default 5-5-5 bitmasks
    rMask = 0x7c00;
    gMask = 0x03e0;
    bMask = 0x001f;
  }

  let paletteOffset = headerSize + extraMaskBytes;
  let paletteCount = 0;
  if (bpp <= 8) {
    paletteCount = clrUsed > 0 ? Math.min(clrUsed, 1 << bpp) : 1 << bpp;
  } else if (clrUsed > 0 && compression !== BI_BITFIELDS) {
    paletteCount = clrUsed;
  }

  const paletteBytes = paletteCount * paletteEntrySize;
  if (paletteOffset + paletteBytes > dib.byteLength) {
    throw new Error('Tabella colori DIB fuori dai limiti.');
  }

  const palette = new Uint8Array(paletteCount * 3);
  for (let i = 0; i < paletteCount; i++) {
    const p = paletteOffset + i * paletteEntrySize;
    palette[i * 3] = dib[p + 2]!; // R
    palette[i * 3 + 1] = dib[p + 1]!; // G
    palette[i * 3 + 2] = dib[p]!; // B
  }

  const pixelOffset = paletteOffset + paletteBytes;
  const rgba = new Uint8ClampedArray(width * height * 4);

  const mapRow = (rowFromStart: number): number =>
    topDown ? rowFromStart : height - 1 - rowFromStart;

  if (compression === BI_RGB || compression === BI_BITFIELDS) {
    const stride = ((width * bpp + 31) >>> 5) * 4;
    if (pixelOffset + stride * height > dib.byteLength) {
      throw new Error('Buffer pixel DIB troncato.');
    }

    for (let srcY = 0; srcY < height; srcY++) {
      const dstY = mapRow(srcY);
      const rowOff = pixelOffset + srcY * stride;

      if (bpp === 1) {
        for (let x = 0; x < width; x++) {
          const byte = dib[rowOff + (x >> 3)]!;
          const idx = (byte >> (7 - (x & 7))) & 1;
          const p = idx * 3;
          writeRgba(rgba, width, height, x, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
      } else if (bpp === 4) {
        for (let x = 0; x < width; x++) {
          const byte = dib[rowOff + (x >> 1)]!;
          const idx = (x & 1) === 0 ? (byte >> 4) & 0x0f : byte & 0x0f;
          const p = idx * 3;
          writeRgba(rgba, width, height, x, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
      } else if (bpp === 8) {
        for (let x = 0; x < width; x++) {
          const idx = dib[rowOff + x]!;
          const p = idx * 3;
          writeRgba(rgba, width, height, x, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
      } else if (bpp === 16) {
        for (let x = 0; x < width; x++) {
          const val = view.getUint16(rowOff + x * 2, true);
          writeRgba(
            rgba,
            width,
            height,
            x,
            dstY,
            extractMaskedChannel(val, rMask),
            extractMaskedChannel(val, gMask),
            extractMaskedChannel(val, bMask),
          );
        }
      } else if (bpp === 24) {
        for (let x = 0; x < width; x++) {
          const p = rowOff + x * 3;
          writeRgba(rgba, width, height, x, dstY, dib[p + 2]!, dib[p + 1]!, dib[p]!);
        }
      } else if (bpp === 32) {
        for (let x = 0; x < width; x++) {
          const val = view.getUint32(rowOff + x * 4, true);
          if (compression === BI_BITFIELDS) {
            writeRgba(
              rgba,
              width,
              height,
              x,
              dstY,
              extractMaskedChannel(val, rMask),
              extractMaskedChannel(val, gMask),
              extractMaskedChannel(val, bMask),
            );
          } else {
            const p = rowOff + x * 4;
            writeRgba(rgba, width, height, x, dstY, dib[p + 2]!, dib[p + 1]!, dib[p]!);
          }
        }
      }
    }
    return { width, height, rgba };
  }

  if (compression === BI_RLE8 && bpp === 8) {
    let pos = pixelOffset;
    let x = 0;
    let srcY = 0;
    while (pos + 1 < dib.byteLength) {
      const count = dib[pos++]!;
      const val = dib[pos++]!;
      if (count > 0) {
        const dstY = mapRow(srcY);
        const p = val * 3;
        const r = palette[p] ?? 0;
        const g = palette[p + 1] ?? 0;
        const b = palette[p + 2] ?? 0;
        for (let k = 0; k < count; k++) {
          writeRgba(rgba, width, height, x++, dstY, r, g, b);
        }
      } else if (val === 0) {
        x = 0;
        srcY++;
      } else if (val === 1) {
        break;
      } else if (val === 2) {
        if (pos + 1 >= dib.byteLength) break;
        x += dib[pos++]!;
        srcY += dib[pos++]!;
      } else {
        const runLen = val;
        if (pos + runLen > dib.byteLength) {
          throw new Error('Corsa RLE8 fuori dai limiti del DIB.');
        }
        const dstY = mapRow(srcY);
        for (let k = 0; k < runLen; k++) {
          const idx = dib[pos++]!;
          const p = idx * 3;
          writeRgba(rgba, width, height, x++, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
        if ((runLen & 1) !== 0 && pos < dib.byteLength) {
          pos++;
        }
      }
    }
    return { width, height, rgba };
  }

  if (compression === BI_RLE4 && bpp === 4) {
    let pos = pixelOffset;
    let x = 0;
    let srcY = 0;
    while (pos + 1 < dib.byteLength) {
      const count = dib[pos++]!;
      const val = dib[pos++]!;
      if (count > 0) {
        const dstY = mapRow(srcY);
        const hi = (val >> 4) & 0x0f;
        const lo = val & 0x0f;
        for (let k = 0; k < count; k++) {
          const idx = (k & 1) === 0 ? hi : lo;
          const p = idx * 3;
          writeRgba(rgba, width, height, x++, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
      } else if (val === 0) {
        x = 0;
        srcY++;
      } else if (val === 1) {
        break;
      } else if (val === 2) {
        if (pos + 1 >= dib.byteLength) break;
        x += dib[pos++]!;
        srcY += dib[pos++]!;
      } else {
        const runLen = val;
        const byteLen = Math.ceil(runLen / 2);
        if (pos + byteLen > dib.byteLength) {
          throw new Error('Corsa RLE4 fuori dai limiti del DIB.');
        }
        const dstY = mapRow(srcY);
        for (let k = 0; k < runLen; k++) {
          const byte = dib[pos + (k >> 1)]!;
          const idx = (k & 1) === 0 ? (byte >> 4) & 0x0f : byte & 0x0f;
          const p = idx * 3;
          writeRgba(rgba, width, height, x++, dstY, palette[p] ?? 0, palette[p + 1] ?? 0, palette[p + 2] ?? 0);
        }
        pos += byteLen;
        if ((byteLen & 1) !== 0 && pos < dib.byteLength) {
          pos++;
        }
      }
    }
    return { width, height, rgba };
  }

  throw new Error(`Compressione DIB non supportata (${compression} a ${bpp} bpp).`);
}
