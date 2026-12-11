import { describe, expect, it } from 'vitest';
import {
  computeDisplaySize,
  computeMinesweeperLayout,
  hitTestMinesweeper,
} from '../layout';

describe('minesweeper layout geometry', () => {
  it('matches measured client & header dimensions across all presets and max custom', () => {
    const beginner = computeMinesweeperLayout(9, 9);
    expect(beginner.canvasW).toBe(164);
    expect(beginner.canvasH).toBe(207);
    expect(beginner.headerRect).toEqual({ x: 9, y: 9, w: 150, h: 37 });
    expect(beginner.leftLedBezelRect).toEqual({ x: 16, y: 15, w: 41, h: 25 });
    expect(beginner.rightLedBezelRect).toEqual({
      x: 109,
      y: 15,
      w: 41,
      h: 25,
    });
    expect(beginner.smileyRect).toEqual({ x: 71, y: 15, w: 26, h: 26 });
    expect(beginner.boardBezelRect).toEqual({
      x: 9,
      y: 52,
      w: 150,
      h: 150,
    });
    expect(beginner.boardGridRect).toEqual({
      x: 12,
      y: 55,
      w: 144,
      h: 144,
    });

    const intermediate = computeMinesweeperLayout(16, 16);
    expect(intermediate.canvasW).toBe(276);
    expect(intermediate.canvasH).toBe(319);
    expect(intermediate.smileyRect.x).toBe(127);

    const expert = computeMinesweeperLayout(16, 30);
    expect(expert.canvasW).toBe(500);
    expect(expert.canvasH).toBe(319);
    expect(expert.smileyRect.x).toBe(239);

    const maxCustom = computeMinesweeperLayout(24, 30);
    expect(maxCustom.canvasW).toBe(500);
    expect(maxCustom.canvasH).toBe(447);
  });

  it('hit-tests smiley button, grid cell boundaries, and margins accurately', () => {
    const layout = computeMinesweeperLayout(9, 9);

    expect(hitTestMinesweeper(layout, 71, 15)).toEqual({ kind: 'smiley' });
    expect(hitTestMinesweeper(layout, 96, 40)).toEqual({ kind: 'smiley' });
    expect(hitTestMinesweeper(layout, 97, 40)).toEqual({ kind: 'none' });

    expect(hitTestMinesweeper(layout, 12, 55)).toEqual({
      kind: 'cell',
      row: 0,
      col: 0,
    });
    expect(hitTestMinesweeper(layout, 27, 70)).toEqual({
      kind: 'cell',
      row: 0,
      col: 0,
    });
    expect(hitTestMinesweeper(layout, 28, 71)).toEqual({
      kind: 'cell',
      row: 1,
      col: 1,
    });
    expect(hitTestMinesweeper(layout, 155, 198)).toEqual({
      kind: 'cell',
      row: 8,
      col: 8,
    });
    expect(hitTestMinesweeper(layout, 156, 199)).toEqual({ kind: 'none' });
  });

  it('keeps 1:1 on desktop, integer scales when maximized, and fits narrow mobile without overflow', () => {
    expect(computeDisplaySize(164, 207, 1200, 720, false)).toEqual({
      cssW: 164,
      cssH: 207,
      scale: 1,
    });

    // Maximized desktop scales cleanly by integer factor
    expect(computeDisplaySize(164, 207, 1200, 720, true)).toEqual({
      cssW: 492,
      cssH: 621,
      scale: 3,
    });

    // Mobile 390px wide: Expert (500x319) fits inside ~378px without overflow
    const mobileExpert = computeDisplaySize(500, 319, 378, 700, true);
    expect(mobileExpert.cssW).toBeLessThanOrEqual(378);
    expect(mobileExpert.cssH).toBeLessThanOrEqual(700);
    expect(mobileExpert.scale).toBeLessThan(1);

    // Mobile 390px wide: Beginner (164x207) scales 2x to 328x414 cleanly
    const mobileBeginner = computeDisplaySize(164, 207, 378, 700, true);
    expect(mobileBeginner).toEqual({
      cssW: 328,
      cssH: 414,
      scale: 2,
    });

    // Continuous upscale during manual window resize fills fractional sizes smoothly
    const resizedBeginner = computeDisplaySize(164, 207, 300, 400, true, true);
    expect(resizedBeginner.cssW).toBe(300);
    expect(resizedBeginner.cssH).toBe(378);
    expect(resizedBeginner.scale).toBeGreaterThan(1.8);
    expect(resizedBeginner.scale).toBeLessThan(2);

    const resizedExpert = computeDisplaySize(500, 319, 750, 500, true, true);
    expect(resizedExpert).toEqual({
      cssW: 750,
      cssH: 478,
      scale: 1.5,
    });
  });
});
