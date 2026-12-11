import { describe, expect, it } from 'vitest';
import { LARGE_CARD_ZOOM, computeLargeCardLogicalSize } from '../display';

describe('display large card scaling', () => {
  it('applies full 1.5x zoom on 1080p maximized playfields', () => {
    const sol1080 = computeLargeCardLogicalSize(1912, 1000, 585, 367);
    expect(sol1080.zoom).toBe(LARGE_CARD_ZOOM);
    expect(sol1080.width).toBe(Math.floor(1912 / 1.5));
    expect(sol1080.height).toBe(Math.floor(1000 / 1.5));
    expect(sol1080.width).toBeGreaterThanOrEqual(585);
    expect(sol1080.height).toBeGreaterThanOrEqual(367);

    const spider1080 = computeLargeCardLogicalSize(1912, 1020, 784, 520);
    expect(spider1080.zoom).toBe(LARGE_CARD_ZOOM);
    expect(spider1080.width).toBe(Math.floor(1912 / 1.5));
    expect(spider1080.height).toBe(Math.floor(1020 / 1.5));
  });

  it('caps zoom cleanly at maxFitZoom on medium 1280x820 and windowed containers', () => {
    const enlargedWin = computeLargeCardLogicalSize(812, 504, 585, 367);
    expect(enlargedWin.zoom).toBeCloseTo(Math.min(812 / 585, 504 / 367), 6);
    expect(enlargedWin.zoom).toBeGreaterThan(1.3);
    expect(enlargedWin.zoom).toBeLessThan(LARGE_CARD_ZOOM);
    expect(enlargedWin.width).toBeGreaterThanOrEqual(585);
    expect(enlargedWin.height).toBeGreaterThanOrEqual(367);

    const hearts1280 = computeLargeCardLogicalSize(1272, 721, 530, 404);
    expect(hearts1280.zoom).toBe(LARGE_CARD_ZOOM);
    expect(hearts1280.width).toBe(Math.floor(1272 / 1.5));
    expect(hearts1280.height).toBe(Math.floor(721 / 1.5));
  });

  it('scales down gracefully on narrow mobile viewports without dropping below logical minimum', () => {
    const mobile = computeLargeCardLogicalSize(386, 750, 585, 367);
    expect(mobile.width).toBe(585);
    expect(mobile.height).toBeGreaterThan(750);
    expect(mobile.zoom).toBeCloseTo(386 / 585, 5);
  });
});
