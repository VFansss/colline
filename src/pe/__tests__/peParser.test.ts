import { describe, expect, it } from 'vitest';
import {
  CARD_BACK_RESOURCE_IDS,
  decodeDib,
  extractBitmapResources,
  loadCardsDllFromBuffer,
} from '../index';

interface SyntheticBitmapEntry {
  id: number;
  dib: Uint8Array;
}

/**
 * Builds a minimal valid synthetic PE32 or PE32+ binary in memory with a single `.rsrc` section
 * containing RT_BITMAP (type 2) entries. Purely synthetic for unit testing.
 */
function buildSyntheticPe(
  entries: readonly SyntheticBitmapEntry[],
  pePlus = false,
): ArrayBuffer {
  const dosSize = 0x80;
  const optSize = pePlus ? 240 : 224;
  const headersTotal = dosSize + 4 + 20 + optSize + 40;
  const rsrcFileOffset = Math.ceil(headersTotal / 0x200) * 0x200;
  const rsrcRva = 0x1000;

  // Layout inside .rsrc:
  // [0]: Level 1 Dir (16 bytes) + 1 entry (8 bytes) -> RT_BITMAP (2)
  // [24]: Level 2 Dir (16 bytes) + N entries (N * 8 bytes)
  // [langBase]: N * (Level 3 Dir (16 bytes) + 1 entry (8 bytes)) = N * 24 bytes
  // [dataEntriesBase]: N * 16 bytes (IMAGE_RESOURCE_DATA_ENTRY)
  // [blobsBase]: concatenated DIB payloads aligned to 4 bytes
  const n = entries.length;
  const lvl1Size = 16 + 8;
  const lvl2Offset = lvl1Size;
  const lvl2Size = 16 + n * 8;
  const langOffset = lvl2Offset + lvl2Size;
  const langSize = n * 24;
  const dataEntryOffset = langOffset + langSize;
  const dataEntrySize = n * 16;
  const blobsOffset = dataEntryOffset + dataEntrySize;

  let blobCursor = blobsOffset;
  const blobOffsets: number[] = [];
  for (const e of entries) {
    blobOffsets.push(blobCursor);
    blobCursor += Math.ceil(e.dib.byteLength / 4) * 4;
  }

  const rsrcRawSize = Math.ceil(blobCursor / 0x200) * 0x200;
  const totalSize = rsrcFileOffset + rsrcRawSize;
  const buf = new ArrayBuffer(totalSize);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // DOS header
  view.setUint16(0, 0x5a4d, true); // 'MZ'
  view.setUint32(0x3c, dosSize, true);

  // PE signature
  view.setUint32(dosSize, 0x00004550, true); // 'PE\0\0'
  const coff = dosSize + 4;
  view.setUint16(coff + 2, 1, true); // NumberOfSections
  view.setUint16(coff + 16, optSize, true);

  // Optional header
  const opt = coff + 20;
  view.setUint16(opt, pePlus ? 0x20b : 0x10b, true);
  const numRvaOff = opt + (pePlus ? 108 : 92);
  const dataDirOff = opt + (pePlus ? 112 : 96);
  view.setUint32(numRvaOff, 16, true);
  // DataDirectory[2] = Resource Table
  view.setUint32(dataDirOff + 16, rsrcRva, true);
  view.setUint32(dataDirOff + 20, blobCursor, true);

  // Section 0: ".rsrc"
  const sec = opt + optSize;
  bytes.set([0x2e, 0x72, 0x73, 0x72, 0x63], sec); // ".rsrc"
  view.setUint32(sec + 8, blobCursor, true); // VirtualSize
  view.setUint32(sec + 12, rsrcRva, true); // VirtualAddress
  view.setUint32(sec + 16, rsrcRawSize, true); // SizeOfRawData
  view.setUint32(sec + 20, rsrcFileOffset, true); // PointerToRawData

  // Level 1 Dir
  view.setUint16(rsrcFileOffset + 14, 1, true); // NumberOfIdEntries
  view.setUint32(rsrcFileOffset + 16, 2, true); // RT_BITMAP
  view.setUint32(rsrcFileOffset + 20, 0x80000000 | lvl2Offset, true);

  // Level 2 Dir
  const l2 = rsrcFileOffset + lvl2Offset;
  view.setUint16(l2 + 14, n, true);
  for (let i = 0; i < n; i++) {
    const entryOff = l2 + 16 + i * 8;
    const l3Rel = langOffset + i * 24;
    const deRel = dataEntryOffset + i * 16;
    const blobRel = blobOffsets[i]!;

    view.setUint32(entryOff, entries[i]!.id, true);
    view.setUint32(entryOff + 4, 0x80000000 | l3Rel, true);

    // Level 3 Dir (1 language entry: 1033)
    const l3 = rsrcFileOffset + l3Rel;
    view.setUint16(l3 + 14, 1, true);
    view.setUint32(l3 + 16, 1033, true);
    view.setUint32(l3 + 20, deRel, true);

    // IMAGE_RESOURCE_DATA_ENTRY
    const de = rsrcFileOffset + deRel;
    view.setUint32(de, rsrcRva + blobRel, true);
    view.setUint32(de + 4, entries[i]!.dib.byteLength, true);

    // Copy DIB payload
    bytes.set(entries[i]!.dib, rsrcFileOffset + blobRel);
  }

  return buf;
}

function makeInfoHeader(
  width: number,
  height: number,
  bpp: number,
  compression: number,
  clrUsed = 0,
): Uint8Array {
  const buf = new Uint8Array(40);
  const v = new DataView(buf.buffer);
  v.setUint32(0, 40, true);
  v.setInt32(4, width, true);
  v.setInt32(8, height, true);
  v.setUint16(12, 1, true);
  v.setUint16(14, bpp, true);
  v.setUint32(16, compression, true);
  v.setUint32(32, clrUsed, true);
  return buf;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

describe('PE resource & DIB parser', () => {
  it('decodes 1bpp, 4bpp, 8bpp, 24bpp, and 32bpp BI_RGB DIBs (bottom-up and top-down)', () => {
    // 1bpp 2x2 bottom-up: palette [black, white]; bottom row = [1, 0], top row = [0, 1]
    const dib1 = concatBytes(
      makeInfoHeader(2, 2, 1, 0, 2),
      new Uint8Array([0, 0, 0, 0, 255, 255, 255, 0]),
      new Uint8Array([0x80, 0, 0, 0, 0x40, 0, 0, 0]),
    );
    const dec1 = decodeDib(dib1);
    expect(dec1.width).toBe(2);
    expect(dec1.height).toBe(2);
    // Top-left (0,0) should be black (0), top-right (1,0) white (255)
    expect(Array.from(dec1.rgba.slice(0, 8))).toEqual([
      0, 0, 0, 255, 255, 255, 255, 255,
    ]);
    // Bottom-left (0,1) should be white (255), bottom-right (1,1) black (0)
    expect(Array.from(dec1.rgba.slice(8, 16))).toEqual([
      255, 255, 255, 255, 0, 0, 0, 255,
    ]);

    // 4bpp 2x1 top-down (height = -1): index 0 = red, index 1 = green
    const dib4 = concatBytes(
      makeInfoHeader(2, -1, 4, 0, 2),
      new Uint8Array([0, 0, 255, 0, 0, 255, 0, 0]),
      new Uint8Array([0x01, 0, 0, 0]),
    );
    const dec4 = decodeDib(dib4);
    expect(Array.from(dec4.rgba)).toEqual([255, 0, 0, 255, 0, 255, 0, 255]);

    // 8bpp 2x1 top-down: index 0 = blue, index 1 = yellow
    const dib8 = concatBytes(
      makeInfoHeader(2, -1, 8, 0, 2),
      new Uint8Array([255, 0, 0, 0, 0, 255, 255, 0]),
      new Uint8Array([0, 1, 0, 0]),
    );
    const dec8 = decodeDib(dib8);
    expect(Array.from(dec8.rgba)).toEqual([0, 0, 255, 255, 255, 255, 0, 255]);

    // 24bpp 2x1 top-down (BGR)
    const dib24 = concatBytes(
      makeInfoHeader(2, -1, 24, 0, 0),
      new Uint8Array([10, 20, 30, 40, 50, 60, 0, 0]),
    );
    const dec24 = decodeDib(dib24);
    expect(Array.from(dec24.rgba)).toEqual([30, 20, 10, 255, 60, 50, 40, 255]);

    // 32bpp 1x1 BI_RGB with 0x00 alpha padding byte -> alpha must be 255
    const dib32 = concatBytes(
      makeInfoHeader(1, -1, 32, 0, 0),
      new Uint8Array([5, 100, 200, 0]),
    );
    const dec32 = decodeDib(dib32);
    expect(Array.from(dec32.rgba)).toEqual([200, 100, 5, 255]);
  });

  it('decodes BI_RLE8 and BI_RLE4 compressed DIBs including word-aligned absolute runs', () => {
    // 4x2 RLE8 bottom-up: palette 0=black, 1=red, 2=green, 3=blue
    const pal = new Uint8Array([
      0, 0, 0, 0,
      0, 0, 255, 0,
      0, 255, 0, 0,
      255, 0, 0, 0,
    ]);
    // Bottom row: repeat 2x red, then absolute 3 bytes? Use 2x red + 2x blue; Top row: absolute 3 bytes (odd -> 1 pad byte) + 1x green
    const rle8Data = new Uint8Array([
      2, 1, 2, 3, 0, 0, // row 0 (bottom): [1,1,3,3] + EOL
      0, 3, 1, 2, 3, 0, // row 1 (top): abs 3 [1,2,3] + pad 0
      1, 0, // [0]
      0, 1, // EOB
    ]);
    const decRle8 = decodeDib(concatBytes(makeInfoHeader(4, 2, 8, 1, 4), pal, rle8Data));
    // Top-left (0,0) = red (1), (1,0) = green (2), (2,0) = blue (3), (3,0) = black (0)
    expect(Array.from(decRle8.rgba.slice(0, 16))).toEqual([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      0, 0, 0, 255,
    ]);
    // Bottom row (y=1): [1, 1, 3, 3]
    expect(Array.from(decRle8.rgba.slice(16, 32))).toEqual([
      255, 0, 0, 255,
      255, 0, 0, 255,
      0, 0, 255, 255,
      0, 0, 255, 255,
    ]);

    // 4x1 RLE4 top-down: alternating nibbles 1 and 2 (count=4, packed=0x12)
    const rle4Data = new Uint8Array([4, 0x12, 0, 1]);
    const decRle4 = decodeDib(concatBytes(makeInfoHeader(4, -1, 4, 2, 4), pal, rle4Data));
    expect(Array.from(decRle4.rgba)).toEqual([
      255, 0, 0, 255,
      0, 255, 0, 255,
      255, 0, 0, 255,
      0, 255, 0, 255,
    ]);
  });

  it('extracts RT_BITMAP resources from synthetic PE32 and PE32+ buffers and loads full 52-card library', () => {
    const entries: SyntheticBitmapEntry[] = [];
    for (let id = 1; id <= 52; id++) {
      entries.push({
        id,
        dib: concatBytes(
          makeInfoHeader(1, -1, 24, 0, 0),
          new Uint8Array([id * 3, id * 2, id, 0]),
        ),
      });
    }
    for (const backId of CARD_BACK_RESOURCE_IDS) {
      entries.push({
        id: backId,
        dib: concatBytes(
          makeInfoHeader(1, -1, 24, 0, 0),
          new Uint8Array([200, backId, 50, 0]),
        ),
      });
    }

    const pe32 = buildSyntheticPe(entries, false);
    const lib32 = loadCardsDllFromBuffer(pe32);
    expect(lib32.faces.size).toBe(52);
    expect(lib32.backs.size).toBe(12);
    expect(Array.from(lib32.faces.get(1)!.rgba)).toEqual([1, 2, 3, 255]);
    expect(Array.from(lib32.faces.get(52)!.rgba)).toEqual([52, 104, 156, 255]);

    const pe64 = buildSyntheticPe(entries, true);
    const map64 = extractBitmapResources(pe64);
    expect(map64.size).toBe(64);
  });

  it('rejects malformed, truncated, out-of-bounds, and incomplete PE buffers', () => {
    expect(() => extractBitmapResources(new ArrayBuffer(16))).toThrow();

    const badMz = new ArrayBuffer(256);
    expect(() => extractBitmapResources(badMz)).toThrow();

    // Missing card #52
    const incompleteEntries: SyntheticBitmapEntry[] = [];
    for (let id = 1; id <= 51; id++) {
      incompleteEntries.push({
        id,
        dib: concatBytes(
          makeInfoHeader(1, -1, 24, 0, 0),
          new Uint8Array([0, 0, 255, 0]),
        ),
      });
    }
    const incompletePe = buildSyntheticPe(incompleteEntries, false);
    expect(() => loadCardsDllFromBuffer(incompletePe)).toThrow(/ID 52/);

    // Out-of-bounds DIB dimensions (> 2048)
    expect(() => decodeDib(makeInfoHeader(9999, 96, 24, 0, 0))).toThrow();
    // Truncated pixel buffer
    expect(() => decodeDib(makeInfoHeader(4, 4, 24, 0, 0))).toThrow();
  });
});
