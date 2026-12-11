export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface StageSize {
  readonly width: number;
  readonly height: number;
}

export interface WindowRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface WindowSizeConstraints {
  readonly minWidth: number;
  readonly minHeight: number;
}

export const MIN_VISIBLE_X = 80;
export const MIN_VISIBLE_TITLE_Y = 24;

function clamp(value: number, min: number, max: number): number {
  if (min >= max) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function clampWindowPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  stage: StageSize,
): { readonly x: number; readonly y: number } {
  const safeStageW = Math.max(1, Math.floor(stage.width));
  const safeStageH = Math.max(1, Math.floor(stage.height));
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  void safeH;

  const minVisibleX = Math.min(MIN_VISIBLE_X, safeW);
  const minX = -(safeW - minVisibleX);
  const maxX = Math.max(0, safeStageW - minVisibleX);
  const maxY = Math.max(0, safeStageH - MIN_VISIBLE_TITLE_Y);

  return {
    x: normalizeZero(Math.round(clamp(x, minX, maxX))),
    y: normalizeZero(Math.round(clamp(y, 0, maxY))),
  };
}

export function clampWindowRectToStage(
  rect: WindowRect,
  constraints: WindowSizeConstraints,
  stage: StageSize,
): WindowRect {
  const safeStageW = Math.max(1, Math.floor(stage.width));
  const safeStageH = Math.max(1, Math.floor(stage.height));
  const effMinW = Math.min(constraints.minWidth, safeStageW);
  const effMinH = Math.min(constraints.minHeight, safeStageH);

  const width = Math.round(clamp(rect.width, effMinW, safeStageW));
  const height = Math.round(clamp(rect.height, effMinH, safeStageH));
  const pos = clampWindowPosition(rect.x, rect.y, width, height, stage);

  return {
    x: pos.x,
    y: pos.y,
    width,
    height,
  };
}

export function computeResizedRect(
  start: WindowRect,
  direction: ResizeDirection,
  dx: number,
  dy: number,
  constraints: WindowSizeConstraints,
  stage: StageSize,
): WindowRect {
  const safeStageW = Math.max(1, Math.floor(stage.width));
  const safeStageH = Math.max(1, Math.floor(stage.height));
  const maxW = Math.max(constraints.minWidth, safeStageW);
  const maxH = Math.max(constraints.minHeight, safeStageH);

  let left = Math.round(start.x);
  let top = Math.round(start.y);
  let right = Math.round(start.x + start.width);
  let bottom = Math.round(start.y + start.height);

  if (direction.includes('e')) {
    const newRight = clamp(
      Math.round(right + dx),
      left + constraints.minWidth,
      Math.min(safeStageW, left + maxW),
    );
    right = Math.max(left + constraints.minWidth, newRight);
  } else if (direction.includes('w')) {
    const minLeft = Math.max(0, right - maxW);
    const maxLeft = right - constraints.minWidth;
    left = clamp(Math.round(left + dx), minLeft, maxLeft);
  }

  if (direction.includes('s')) {
    const newBottom = clamp(
      Math.round(bottom + dy),
      top + constraints.minHeight,
      Math.min(safeStageH, top + maxH),
    );
    bottom = Math.max(top + constraints.minHeight, newBottom);
  } else if (direction.includes('n')) {
    const minTop = Math.max(0, bottom - maxH);
    const maxTop = bottom - constraints.minHeight;
    top = clamp(Math.round(top + dy), minTop, maxTop);
  }

  return {
    x: normalizeZero(left),
    y: normalizeZero(top),
    width: right - left,
    height: bottom - top,
  };
}
