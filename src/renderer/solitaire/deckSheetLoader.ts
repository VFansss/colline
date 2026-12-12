import {
  DECK_SHEET_HEIGHT,
  DECK_SHEET_WIDTH,
  detectByorFileKind,
  getAllCardSlots,
  getCardSlotRect,
  isValidDeckSheetDimensions,
  validateDeckSheetSignature,
} from '../../core/cardBuilder';
import {
  loadCardsDllFromBuffer,
  type DecodedBitmap,
  type ParsedCardsLibrary,
} from '../../pe';

interface DecodedImageSource {
  readonly image: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly close?: () => void;
}

async function decodeImageFromBuffer(
  buffer: ArrayBuffer,
  mimeType?: string,
): Promise<DecodedImageSource> {
  const blob = new Blob([buffer], mimeType ? { type: mimeType } : undefined);

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        image: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement if createImageBitmap rejects or is unsupported for this type
    }
  }

  return await new Promise<DecodedImageSource>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        image: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossibile decodificare il file immagine.'));
    };
    img.src = url;
  });
}

/**
 * Decodes a CollineOS PNG (or compatible image) deck sheet poster into a ParsedCardsLibrary.
 */
export async function loadDeckSheetFromBuffer(
  buffer: ArrayBuffer,
  mimeType?: string,
): Promise<ParsedCardsLibrary> {
  const decoded = await decodeImageFromBuffer(buffer, mimeType);
  try {
    if (!isValidDeckSheetDimensions(decoded.width, decoded.height)) {
      throw new Error(
        `Dimensioni immagine non compatibili con un mazzo CollineOS (${decoded.width}×${decoded.height}).`,
      );
    }

    const canvas = document.createElement('canvas');
    canvas.width = DECK_SHEET_WIDTH;
    canvas.height = DECK_SHEET_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Impossibile creare il contesto Canvas per il mazzo.');
    }

    const isExact =
      decoded.width === DECK_SHEET_WIDTH &&
      decoded.height === DECK_SHEET_HEIGHT;
    ctx.imageSmoothingEnabled = !isExact;
    if (!isExact) {
      ctx.imageSmoothingQuality = 'high';
    }
    ctx.clearRect(0, 0, DECK_SHEET_WIDTH, DECK_SHEET_HEIGHT);
    ctx.drawImage(decoded.image, 0, 0, DECK_SHEET_WIDTH, DECK_SHEET_HEIGHT);

    const fullImgData = ctx.getImageData(
      0,
      0,
      DECK_SHEET_WIDTH,
      DECK_SHEET_HEIGHT,
    );
    const { data, width } = fullImgData;

    const sampleRgb = (x: number, y: number): readonly [number, number, number] => {
      const idx = (y * width + x) * 4;
      return [data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0];
    };

    if (!validateDeckSheetSignature(sampleRgb)) {
      throw new Error('Immagine non riconosciuta come mazzo CollineOS.');
    }

    const faces = new Map<number, DecodedBitmap>();
    const backs = new Map<number, DecodedBitmap>();

    for (const slot of getAllCardSlots()) {
      const rect = getCardSlotRect(slot.col, slot.row);
      const rgba = new Uint8ClampedArray(rect.w * rect.h * 4);
      for (let row = 0; row < rect.h; row++) {
        const srcStart = ((rect.y + row) * width + rect.x) * 4;
        const dstStart = row * rect.w * 4;
        rgba.set(data.subarray(srcStart, srcStart + rect.w * 4), dstStart);
      }
      const bmp: DecodedBitmap = {
        width: rect.w,
        height: rect.h,
        rgba,
      };
      if (slot.kind === 'face') {
        faces.set(slot.id, bmp);
      } else {
        backs.set(slot.id, bmp);
      }
    }

    return { faces, backs };
  } finally {
    decoded.close?.();
  }
}

/**
 * Loads either a classic PE cards.dll/exe or a CollineOS PNG deck sheet in memory.
 */
export async function loadCardsPackageFromFile(
  file: File,
): Promise<ParsedCardsLibrary> {
  const buffer = await file.arrayBuffer();
  const kind = detectByorFileKind(new Uint8Array(buffer));
  if (kind === 'pe') {
    return loadCardsDllFromBuffer(buffer);
  }
  if (kind === 'image') {
    return await loadDeckSheetFromBuffer(buffer, file.type);
  }
  throw new Error(
    'Formato file non valido: seleziona un mazzo PNG CollineOS oppure cards.dll.',
  );
}
