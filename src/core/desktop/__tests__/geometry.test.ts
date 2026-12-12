import { describe, expect, it } from 'vitest';
import {
  MIN_VISIBLE_TITLE_Y,
  MIN_VISIBLE_X,
  clampWindowPosition,
  clampWindowRectToStage,
  computeResizedRect,
} from '../geometry';

const STAGE = { width: 1200, height: 760 };
const CONSTRAINTS = { minWidth: 360, minHeight: 280 };

describe('desktop window geometry', () => {
  it('clamps window position so title bar never escapes above top or fully off-screen', () => {
    expect(clampWindowPosition(100, -40, 500, 350, STAGE)).toEqual({
      x: 100,
      y: 0,
    });

    expect(clampWindowPosition(-600, 120, 500, 350, STAGE)).toEqual({
      x: -(500 - MIN_VISIBLE_X),
      y: 120,
    });

    expect(clampWindowPosition(2000, 120, 500, 350, STAGE)).toEqual({
      x: STAGE.width - MIN_VISIBLE_X,
      y: 120,
    });

    expect(clampWindowPosition(150, 900, 500, 350, STAGE)).toEqual({
      x: 150,
      y: STAGE.height - MIN_VISIBLE_TITLE_Y,
    });
  });

  it('clamps stored window rect dimensions and position to stage bounds', () => {
    expect(
      clampWindowRectToStage(
        { x: -100, y: -20, width: 200, height: 150 },
        CONSTRAINTS,
        STAGE,
      ),
    ).toEqual({
      x: -100,
      y: 0,
      width: 360,
      height: 280,
    });

    expect(
      clampWindowRectToStage(
        { x: 100, y: 50, width: 1600, height: 1000 },
        CONSTRAINTS,
        STAGE,
      ),
    ).toEqual({
      x: 100,
      y: 50,
      width: 1200,
      height: 760,
    });
  });

  it('resizes across all 8 directions without drifting opposite edges', () => {
    const start = { x: 200, y: 120, width: 500, height: 400 };
    const rightEdge = start.x + start.width;
    const bottomEdge = start.y + start.height;

    expect(
      computeResizedRect(start, 'e', 80, 0, CONSTRAINTS, STAGE),
    ).toEqual({ x: 200, y: 120, width: 580, height: 400 });

    expect(
      computeResizedRect(start, 's', 0, 90, CONSTRAINTS, STAGE),
    ).toEqual({ x: 200, y: 120, width: 500, height: 490 });

    expect(
      computeResizedRect(start, 'se', 80, 90, CONSTRAINTS, STAGE),
    ).toEqual({ x: 200, y: 120, width: 580, height: 490 });

    const fromWest = computeResizedRect(start, 'w', -50, 0, CONSTRAINTS, STAGE);
    expect(fromWest).toEqual({ x: 150, y: 120, width: 550, height: 400 });
    expect(fromWest.x + fromWest.width).toBe(rightEdge);

    const fromNorth = computeResizedRect(start, 'n', 0, -40, CONSTRAINTS, STAGE);
    expect(fromNorth).toEqual({ x: 200, y: 80, width: 500, height: 440 });
    expect(fromNorth.y + fromNorth.height).toBe(bottomEdge);

    expect(
      computeResizedRect(start, 'nw', -50, -40, CONSTRAINTS, STAGE),
    ).toEqual({ x: 150, y: 80, width: 550, height: 440 });

    expect(
      computeResizedRect(start, 'ne', 60, -40, CONSTRAINTS, STAGE),
    ).toEqual({ x: 200, y: 80, width: 560, height: 440 });

    expect(
      computeResizedRect(start, 'sw', -50, 60, CONSTRAINTS, STAGE),
    ).toEqual({ x: 150, y: 120, width: 550, height: 460 });
  });

  it('enforces minimum size without shifting opposite edge and clamps to stage edges', () => {
    const start = { x: 200, y: 120, width: 500, height: 400 };
    const rightEdge = start.x + start.width;
    const bottomEdge = start.y + start.height;

    const minWest = computeResizedRect(start, 'w', 400, 0, CONSTRAINTS, STAGE);
    expect(minWest).toEqual({
      x: rightEdge - CONSTRAINTS.minWidth,
      y: 120,
      width: CONSTRAINTS.minWidth,
      height: 400,
    });
    expect(minWest.x + minWest.width).toBe(rightEdge);

    const minNorth = computeResizedRect(start, 'n', 0, 300, CONSTRAINTS, STAGE);
    expect(minNorth).toEqual({
      x: 200,
      y: bottomEdge - CONSTRAINTS.minHeight,
      width: 500,
      height: CONSTRAINTS.minHeight,
    });
    expect(minNorth.y + minNorth.height).toBe(bottomEdge);

    const topClamped = computeResizedRect(
      start,
      'n',
      0,
      -300,
      CONSTRAINTS,
      STAGE,
    );
    expect(topClamped).toEqual({
      x: 200,
      y: 0,
      width: 500,
      height: bottomEdge,
    });

    const leftClamped = computeResizedRect(
      start,
      'w',
      -500,
      0,
      CONSTRAINTS,
      STAGE,
    );
    expect(leftClamped).toEqual({
      x: 0,
      y: 120,
      width: rightEdge,
      height: 400,
    });

    const southEastClamped = computeResizedRect(
      start,
      'se',
      2000,
      2000,
      CONSTRAINTS,
      STAGE,
    );
    expect(southEastClamped).toEqual({
      x: 200,
      y: 120,
      width: STAGE.width - 200,
      height: STAGE.height - 120,
    });
  });
});
