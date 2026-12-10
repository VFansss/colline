export interface PeSection {
  readonly name: string;
  readonly virtualSize: number;
  readonly virtualAddress: number;
  readonly rawDataSize: number;
  readonly rawDataOffset: number;
}

const MAX_SECTIONS = 96;
const MAX_RESOURCE_ENTRIES = 4096;
const MAX_RESOURCE_SIZE = 8 * 1024 * 1024;
const RT_BITMAP = 2;

function readSectionName(bytes: Uint8Array, offset: number): string {
  let out = '';
  for (let i = 0; i < 8; i++) {
    const ch = bytes[offset + i] ?? 0;
    if (ch === 0) break;
    out += String.fromCharCode(ch);
  }
  return out;
}

function rvaToFileOffset(
  rva: number,
  sections: readonly PeSection[],
  fileSize: number,
): number | null {
  for (const sec of sections) {
    const span = Math.max(sec.virtualSize, sec.rawDataSize);
    if (rva >= sec.virtualAddress && rva < sec.virtualAddress + span) {
      const delta = rva - sec.virtualAddress;
      if (delta >= sec.rawDataSize) {
        return null;
      }
      const fileOffset = sec.rawDataOffset + delta;
      if (fileOffset < 0 || fileOffset >= fileSize) {
        return null;
      }
      return fileOffset;
    }
  }
  return null;
}

interface DirEntry {
  readonly nameOrId: number;
  readonly offsetToData: number;
}

function readResourceDirectory(
  view: DataView,
  rsrcRootOffset: number,
  relOffset: number,
  fileSize: number,
  visitedCounter: { count: number },
): DirEntry[] {
  const dirOffset = rsrcRootOffset + (relOffset & 0x7fffffff);
  if (dirOffset < 0 || dirOffset + 16 > fileSize) {
    throw new Error('Intestazione directory risorse fuori dai limiti del file PE.');
  }
  const numNamed = view.getUint16(dirOffset + 12, true);
  const numIds = view.getUint16(dirOffset + 14, true);
  const total = numNamed + numIds;
  visitedCounter.count += total;
  if (total > MAX_RESOURCE_ENTRIES || visitedCounter.count > MAX_RESOURCE_ENTRIES) {
    throw new Error('Troppe voci nella directory risorse PE.');
  }
  const entriesStart = dirOffset + 16;
  if (entriesStart + total * 8 > fileSize) {
    throw new Error('Tabella voci risorse PE troncata.');
  }
  const entries: DirEntry[] = [];
  for (let i = 0; i < total; i++) {
    const off = entriesStart + i * 8;
    entries.push({
      nameOrId: view.getUint32(off, true),
      offsetToData: view.getUint32(off + 4, true),
    });
  }
  return entries;
}

/**
 * Extracts all numeric RT_BITMAP (type 2) resource blobs from a PE32 or PE32+ buffer.
 * Fully bounded client-side parser over ArrayBuffer.
 */
export function extractBitmapResources(buffer: ArrayBuffer): Map<number, Uint8Array> {
  const size = buffer.byteLength;
  if (size < 64) {
    throw new Error('File troppo piccolo per essere un eseguibile/DLL PE valido.');
  }
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  if (view.getUint16(0, true) !== 0x5a4d) {
    throw new Error('Firma DOS MZ non trovata.');
  }

  const eLfanew = view.getUint32(0x3c, true);
  if (eLfanew < 0x40 || eLfanew + 24 > size) {
    throw new Error('Offset header PE non valido.');
  }
  if (view.getUint32(eLfanew, true) !== 0x00004550) {
    throw new Error('Firma PE\\0\\0 non trovata.');
  }

  const coffOffset = eLfanew + 4;
  const numberOfSections = view.getUint16(coffOffset + 2, true);
  const sizeOfOptionalHeader = view.getUint16(coffOffset + 16, true);
  if (numberOfSections === 0 || numberOfSections > MAX_SECTIONS) {
    throw new Error('Numero di sezioni PE non valido.');
  }

  const optOffset = coffOffset + 20;
  if (optOffset + sizeOfOptionalHeader > size || sizeOfOptionalHeader < 96) {
    throw new Error('Optional header PE mancante o troncato.');
  }

  const magic = view.getUint16(optOffset, true);
  let numberOfRvaAndSizesOffset: number;
  let dataDirOffset: number;
  if (magic === 0x10b) {
    // PE32
    numberOfRvaAndSizesOffset = optOffset + 92;
    dataDirOffset = optOffset + 96;
  } else if (magic === 0x20b) {
    // PE32+
    if (sizeOfOptionalHeader < 112) {
      throw new Error('Optional header PE32+ troppo corto.');
    }
    numberOfRvaAndSizesOffset = optOffset + 108;
    dataDirOffset = optOffset + 112;
  } else {
    throw new Error(`Formato PE non supportato (magic 0x${magic.toString(16)}).`);
  }

  const numberOfRvaAndSizes = view.getUint32(numberOfRvaAndSizesOffset, true);
  const sectionTableOffset = optOffset + sizeOfOptionalHeader;
  if (sectionTableOffset + numberOfSections * 40 > size) {
    throw new Error('Tabella sezioni PE troncata.');
  }

  const sections: PeSection[] = [];
  for (let i = 0; i < numberOfSections; i++) {
    const sOff = sectionTableOffset + i * 40;
    sections.push({
      name: readSectionName(bytes, sOff),
      virtualSize: view.getUint32(sOff + 8, true),
      virtualAddress: view.getUint32(sOff + 12, true),
      rawDataSize: view.getUint32(sOff + 16, true),
      rawDataOffset: view.getUint32(sOff + 20, true),
    });
  }

  let rsrcRva = 0;
  let rsrcSize = 0;
  if (numberOfRvaAndSizes >= 3 && dataDirOffset + 24 <= optOffset + sizeOfOptionalHeader) {
    rsrcRva = view.getUint32(dataDirOffset + 16, true);
    rsrcSize = view.getUint32(dataDirOffset + 20, true);
  }
  if (rsrcRva === 0 || rsrcSize === 0) {
    const rsrcSec = sections.find((s) => s.name === '.rsrc');
    if (!rsrcSec) {
      throw new Error('Nessuna sezione risorse (.rsrc) trovata nel file.');
    }
    rsrcRva = rsrcSec.virtualAddress;
    rsrcSize = rsrcSec.rawDataSize;
  }

  const rsrcRootOffset = rvaToFileOffset(rsrcRva, sections, size);
  if (rsrcRootOffset === null) {
    throw new Error('Indirizzo RVA della tabella risorse non mappabile.');
  }

  const bitmaps = new Map<number, Uint8Array>();
  const visitedCounter = { count: 0 };

  // Level 1: Resource Types -> look for RT_BITMAP (2)
  const typeEntries = readResourceDirectory(
    view,
    rsrcRootOffset,
    0,
    size,
    visitedCounter,
  );
  const bitmapTypeEntry = typeEntries.find(
    (e) =>
      (e.nameOrId & 0x80000000) === 0 &&
      e.nameOrId === RT_BITMAP &&
      (e.offsetToData & 0x80000000) !== 0,
  );

  if (!bitmapTypeEntry) {
    return bitmaps;
  }

  // Level 2: Resource IDs
  const idEntries = readResourceDirectory(
    view,
    rsrcRootOffset,
    bitmapTypeEntry.offsetToData,
    size,
    visitedCounter,
  );

  for (const idEntry of idEntries) {
    if ((idEntry.nameOrId & 0x80000000) !== 0) {
      continue; // Skip string-named resources
    }
    const resId = idEntry.nameOrId & 0xffff;
    if ((idEntry.offsetToData & 0x80000000) === 0) {
      continue;
    }

    // Level 3: Language entries -> take first valid data entry
    const langEntries = readResourceDirectory(
      view,
      rsrcRootOffset,
      idEntry.offsetToData,
      size,
      visitedCounter,
    );
    const dataNode = langEntries.find((l) => (l.offsetToData & 0x80000000) === 0);
    if (!dataNode) {
      continue;
    }

    const dataEntryOff = rsrcRootOffset + dataNode.offsetToData;
    if (dataEntryOff < 0 || dataEntryOff + 16 > size) {
      throw new Error(`Voce dati risorsa #${resId} fuori dai limiti.`);
    }

    const dataRva = view.getUint32(dataEntryOff, true);
    const dataSize = view.getUint32(dataEntryOff + 4, true);
    if (dataSize < 12 || dataSize > MAX_RESOURCE_SIZE) {
      throw new Error(`Dimensione risorsa #${resId} non valida (${dataSize} byte).`);
    }

    const dataFileOffset = rvaToFileOffset(dataRva, sections, size);
    if (dataFileOffset === null || dataFileOffset + dataSize > size) {
      throw new Error(`Dati bitmap #${resId} fuori dai limiti del file PE.`);
    }

    bitmaps.set(resId, bytes.slice(dataFileOffset, dataFileOffset + dataSize));
  }

  return bitmaps;
}
