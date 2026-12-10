import { decodeDib, type DecodedBitmap } from './dibDecoder';
import { extractBitmapResources } from './peResources';

export const CARD_BACK_RESOURCE_IDS = [
  54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65,
] as const;

export interface ParsedCardsLibrary {
  readonly faces: ReadonlyMap<number, DecodedBitmap>;
  readonly backs: ReadonlyMap<number, DecodedBitmap>;
}

/**
 * Loads a cards DLL binary purely in memory and extracts the 52 card faces (1..52)
 * plus optional card backs (54..65).
 */
export function loadCardsDllFromBuffer(buffer: ArrayBuffer): ParsedCardsLibrary {
  const resources = extractBitmapResources(buffer);
  if (resources.size === 0) {
    throw new Error('Nessuna risorsa bitmap (RT_BITMAP) trovata nel file.');
  }

  const faces = new Map<number, DecodedBitmap>();
  for (let id = 1; id <= 52; id++) {
    const raw = resources.get(id);
    if (!raw) {
      throw new Error(`Risorsa carta mancante: ID ${id} (richiesti 1..52).`);
    }
    faces.set(id, decodeDib(raw));
  }

  const backs = new Map<number, DecodedBitmap>();
  for (const backId of CARD_BACK_RESOURCE_IDS) {
    const raw = resources.get(backId);
    if (raw) {
      try {
        backs.set(backId, decodeDib(raw));
      } catch {
        // Optional back skipped if corrupted; default procedural fallback covers it
      }
    }
  }

  return { faces, backs };
}
