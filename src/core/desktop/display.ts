export const LARGE_CARD_ZOOM = 1.5;

export interface LargeCardLogicalSize {
  readonly width: number;
  readonly height: number;
  readonly zoom: number;
}

export function computeLargeCardLogicalSize(
  playfieldW: number,
  playfieldH: number,
  minW: number,
  minH: number,
): LargeCardLogicalSize {
  const pw = Math.max(1, playfieldW);
  const ph = Math.max(1, playfieldH);
  const maxFitZoom = Math.min(pw / minW, ph / minH);

  if (maxFitZoom > 1) {
    const zoom = Math.min(LARGE_CARD_ZOOM, maxFitZoom);
    return {
      width: Math.max(minW, Math.floor(pw / zoom)),
      height: Math.max(minH, Math.floor(ph / zoom)),
      zoom,
    };
  }

  const scale = Math.max(minW / pw, minH / ph, 1);
  return {
    width: Math.round(pw * scale),
    height: Math.round(ph * scale),
    zoom: 1 / scale,
  };
}
