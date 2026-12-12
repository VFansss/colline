export type UrlImageLoadResult =
  | { readonly kind: 'ok'; readonly image: HTMLImageElement }
  | { readonly kind: 'invalid_url' }
  | { readonly kind: 'cors_or_load_error' };

export type ClipboardImageReadResult =
  | { readonly kind: 'ok'; readonly image: HTMLImageElement }
  | { readonly kind: 'empty' }
  | { readonly kind: 'unsupported' };

export interface PastePayload {
  readonly file: File | null;
  readonly urlText: string | null;
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
        reject(new Error('Invalid image dimensions'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image blob'));
    };
    img.src = url;
  });
}

export async function loadImageFromUrl(rawUrl: string): Promise<UrlImageLoadResult> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'invalid_url' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'data:') {
    return { kind: 'invalid_url' };
  }

  return await new Promise<UrlImageLoadResult>((resolve) => {
    const img = new Image();
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
        resolve({ kind: 'cors_or_load_error' });
        return;
      }
      resolve({ kind: 'ok', image: img });
    };
    img.onerror = () => {
      resolve({ kind: 'cors_or_load_error' });
    };
    img.src = parsed.href;
  });
}

export async function readImageFromNavigatorClipboard(): Promise<ClipboardImageReadResult> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.read) {
    return { kind: 'unsupported' };
  }
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const imageType = item.types.find((t) => t.startsWith('image/'));
      if (imageType) {
        const blob = await item.getType(imageType);
        const image = await loadImageFromBlob(blob);
        return { kind: 'ok', image };
      }
    }
    return { kind: 'empty' };
  } catch {
    return { kind: 'unsupported' };
  }
}

export function extractClipboardPastePayload(
  data: DataTransfer | null,
): PastePayload {
  if (!data) {
    return { file: null, urlText: null };
  }

  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        return { file, urlText: null };
      }
    }
  }

  for (const file of Array.from(data.files ?? [])) {
    if (file.type.startsWith('image/')) {
      return { file, urlText: null };
    }
  }

  const text = data.getData('text/plain')?.trim() ?? '';
  if (text.startsWith('http://') || text.startsWith('https://')) {
    return { file: null, urlText: text };
  }

  return { file: null, urlText: null };
}
