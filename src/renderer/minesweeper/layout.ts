export const TILE_SIZE = 16;
export const OUTER_HIGHLIGHT_PX = 3;
export const HEADER_X = 9;
export const HEADER_Y = 9;
export const HEADER_HEIGHT = 37;
export const HEADER_BEVEL_PX = 2;
export const LED_OUTER_W = 41;
export const LED_OUTER_H = 25;
export const LED_INNER_W = 39;
export const LED_INNER_H = 23;
export const LED_DIGIT_W = 13;
export const LED_DIGIT_H = 23;
export const SMILEY_SIZE = 26;
export const BOARD_BEVEL_PX = 3;
export const BOARD_OFFSET_X = 12;
export const BOARD_OFFSET_Y = 55;
export const RIGHT_MARGIN_PX = 8;
export const BOTTOM_MARGIN_PX = 8;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface MinesweeperLayout {
  readonly rows: number;
  readonly cols: number;
  readonly canvasW: number;
  readonly canvasH: number;
  readonly headerRect: Rect;
  readonly leftLedBezelRect: Rect;
  readonly leftLedInnerRect: Rect;
  readonly rightLedBezelRect: Rect;
  readonly rightLedInnerRect: Rect;
  readonly smileyRect: Rect;
  readonly boardBezelRect: Rect;
  readonly boardGridRect: Rect;
}

export type MinesweeperHitTarget =
  | { readonly kind: 'smiley' }
  | { readonly kind: 'cell'; readonly row: number; readonly col: number }
  | { readonly kind: 'none' };

export interface DisplaySizeResult {
  readonly cssW: number;
  readonly cssH: number;
  readonly scale: number;
}

export function computeMinesweeperLayout(
  rows: number,
  cols: number,
): MinesweeperLayout {
  const safeRows = Math.max(1, Math.trunc(rows) | 0);
  const safeCols = Math.max(1, Math.trunc(cols) | 0);
  const gridW = Math.imul(safeCols, TILE_SIZE) | 0;
  const gridH = Math.imul(safeRows, TILE_SIZE) | 0;
  const canvasW = (BOARD_OFFSET_X + gridW + RIGHT_MARGIN_PX) | 0;
  const canvasH = (BOARD_OFFSET_Y + gridH + BOTTOM_MARGIN_PX) | 0;

  return {
    rows: safeRows,
    cols: safeCols,
    canvasW,
    canvasH,
    headerRect: {
      x: HEADER_X,
      y: HEADER_Y,
      w: (canvasW - 14) | 0,
      h: HEADER_HEIGHT,
    },
    leftLedBezelRect: {
      x: 16,
      y: 15,
      w: LED_OUTER_W,
      h: LED_OUTER_H,
    },
    leftLedInnerRect: {
      x: 17,
      y: 16,
      w: LED_INNER_W,
      h: LED_INNER_H,
    },
    rightLedBezelRect: {
      x: (canvasW - 55) | 0,
      y: 15,
      w: LED_OUTER_W,
      h: LED_OUTER_H,
    },
    rightLedInnerRect: {
      x: (canvasW - 54) | 0,
      y: 16,
      w: LED_INNER_W,
      h: LED_INNER_H,
    },
    smileyRect: {
      x: (BOARD_OFFSET_X + Math.floor(gridW / 2) - 13) | 0,
      y: 15,
      w: SMILEY_SIZE,
      h: SMILEY_SIZE,
    },
    boardBezelRect: {
      x: 9,
      y: 52,
      w: (gridW + 6) | 0,
      h: (gridH + 6) | 0,
    },
    boardGridRect: {
      x: BOARD_OFFSET_X,
      y: BOARD_OFFSET_Y,
      w: gridW,
      h: gridH,
    },
  };
}

function pointInRect(x: number, y: number, rect: Rect): boolean {
  return (
    x >= rect.x &&
    x < rect.x + rect.w &&
    y >= rect.y &&
    y < rect.y + rect.h
  );
}

export function hitTestMinesweeper(
  layout: MinesweeperLayout,
  lx: number,
  ly: number,
): MinesweeperHitTarget {
  if (pointInRect(lx, ly, layout.smileyRect)) {
    return { kind: 'smiley' };
  }
  if (pointInRect(lx, ly, layout.boardGridRect)) {
    const col = Math.floor((lx - layout.boardGridRect.x) / TILE_SIZE);
    const row = Math.floor((ly - layout.boardGridRect.y) / TILE_SIZE);
    if (row >= 0 && row < layout.rows && col >= 0 && col < layout.cols) {
      return { kind: 'cell', row, col };
    }
  }
  return { kind: 'none' };
}

export function computeDisplaySize(
  canvasW: number,
  canvasH: number,
  availW: number,
  availH: number,
  allowUpscale: boolean,
  continuousUpscale = false,
): DisplaySizeResult {
  const safeAvailW = Math.max(1, Math.floor(availW));
  const safeAvailH = Math.max(1, Math.floor(availH));
  const fitScale = Math.min(safeAvailW / canvasW, safeAvailH / canvasH);

  if (!allowUpscale) {
    if (fitScale >= 1) {
      return { cssW: canvasW, cssH: canvasH, scale: 1 };
    }
    return {
      cssW: Math.max(1, Math.floor(canvasW * fitScale)),
      cssH: Math.max(1, Math.floor(canvasH * fitScale)),
      scale: fitScale,
    };
  }

  if (continuousUpscale) {
    if (fitScale === 1) {
      return { cssW: canvasW, cssH: canvasH, scale: 1 };
    }
    return {
      cssW: Math.max(1, Math.floor(canvasW * fitScale)),
      cssH: Math.max(1, Math.floor(canvasH * fitScale)),
      scale: fitScale,
    };
  }

  if (fitScale >= 2) {
    const intScale = Math.floor(fitScale);
    return {
      cssW: Math.imul(canvasW, intScale) | 0,
      cssH: Math.imul(canvasH, intScale) | 0,
      scale: intScale,
    };
  }

  if (fitScale >= 1) {
    return { cssW: canvasW, cssH: canvasH, scale: 1 };
  }

  return {
    cssW: Math.max(1, Math.floor(canvasW * fitScale)),
    cssH: Math.max(1, Math.floor(canvasH * fitScale)),
    scale: fitScale,
  };
}
