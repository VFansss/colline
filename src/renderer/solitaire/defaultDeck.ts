import {
  BACK_ORDER,
  CARD_H,
  CARD_W,
  clearCardCorners,
  createOffscreenCardCanvas,
  strokeCardRoundedBorder,
  type CardAtlas,
} from './atlas';
import type { Rank, Suit } from '../../core/solitaire';

// 5x7 crisp bitmap font for card corner ranks
const RANK_GLYPHS: Record<string, readonly string[]> = {
  A: [
    '..#..',
    '.#.#.',
    '#...#',
    '#####',
    '#...#',
    '#...#',
    '#...#',
  ],
  '2': [
    '.###.',
    '#...#',
    '....#',
    '..##.',
    '.#...',
    '#....',
    '#####',
  ],
  '3': [
    '####.',
    '....#',
    '....#',
    '.###.',
    '....#',
    '....#',
    '####.',
  ],
  '4': [
    '...#.',
    '..##.',
    '.#.#.',
    '#..#.',
    '#####',
    '...#.',
    '...#.',
  ],
  '5': [
    '#####',
    '#....',
    '####.',
    '....#',
    '....#',
    '#...#',
    '.###.',
  ],
  '6': [
    '.###.',
    '#....',
    '#....',
    '####.',
    '#...#',
    '#...#',
    '.###.',
  ],
  '7': [
    '#####',
    '....#',
    '...#.',
    '..#..',
    '.#...',
    '.#...',
    '.#...',
  ],
  '8': [
    '.###.',
    '#...#',
    '#...#',
    '.###.',
    '#...#',
    '#...#',
    '.###.',
  ],
  '9': [
    '.###.',
    '#...#',
    '#...#',
    '.####',
    '....#',
    '....#',
    '.###.',
  ],
  '1': [
    '.#.',
    '##.',
    '.#.',
    '.#.',
    '.#.',
    '.#.',
    '###',
  ],
  '0': [
    '.###.',
    '#...#',
    '#...#',
    '#...#',
    '#...#',
    '#...#',
    '.###.',
  ],
  J: [
    '..###',
    '...#.',
    '...#.',
    '...#.',
    '#..#.',
    '#..#.',
    '.##..',
  ],
  Q: [
    '.###.',
    '#...#',
    '#...#',
    '#...#',
    '#.#.#',
    '#..#.',
    '.##.#',
  ],
  K: [
    '#...#',
    '#..#.',
    '#.#..',
    '##...',
    '#.#..',
    '#..#.',
    '#...#',
  ],
};

// Bold 2px-stroke 8x11 (and 3x11 / 6x11 for "10") glyphs for Jumbo-Index mode
const LARGE_RANK_GLYPHS: Record<string, readonly string[]> = {
  A: [
    '...##...',
    '..####..',
    '.##..##.',
    '##....##',
    '##....##',
    '########',
    '########',
    '##....##',
    '##....##',
    '##....##',
    '##....##',
  ],
  '2': [
    '.######.',
    '########',
    '##....##',
    '......##',
    '.....##.',
    '...###..',
    '.###....',
    '##......',
    '##......',
    '########',
    '########',
  ],
  '3': [
    '.######.',
    '########',
    '......##',
    '......##',
    '..#####.',
    '..#####.',
    '......##',
    '......##',
    '##....##',
    '########',
    '.######.',
  ],
  '4': [
    '....###.',
    '...####.',
    '..##.##.',
    '.##..##.',
    '##...##.',
    '########',
    '########',
    '.....##.',
    '.....##.',
    '.....##.',
    '.....##.',
  ],
  '5': [
    '########',
    '########',
    '##......',
    '##......',
    '#######.',
    '########',
    '......##',
    '......##',
    '##....##',
    '########',
    '.######.',
  ],
  '6': [
    '.######.',
    '########',
    '##......',
    '##......',
    '#######.',
    '########',
    '##....##',
    '##....##',
    '##....##',
    '########',
    '.######.',
  ],
  '7': [
    '########',
    '########',
    '......##',
    '.....##.',
    '....##..',
    '...##...',
    '..##....',
    '..##....',
    '..##....',
    '..##....',
    '..##....',
  ],
  '8': [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '.######.',
    '.######.',
    '##....##',
    '##....##',
    '##....##',
    '########',
    '.######.',
  ],
  '9': [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '##....##',
    '########',
    '.#######',
    '......##',
    '......##',
    '########',
    '.######.',
  ],
  '1': [
    '.##',
    '###',
    '###',
    '.##',
    '.##',
    '.##',
    '.##',
    '.##',
    '.##',
    '###',
    '###',
  ],
  '0': [
    '.####.',
    '######',
    '##..##',
    '##..##',
    '##..##',
    '##..##',
    '##..##',
    '##..##',
    '##..##',
    '######',
    '.####.',
  ],
  J: [
    '..######',
    '..######',
    '.....##.',
    '.....##.',
    '.....##.',
    '.....##.',
    '.....##.',
    '##...##.',
    '##...##.',
    '#######.',
    '.#####..',
  ],
  Q: [
    '.######.',
    '########',
    '##....##',
    '##....##',
    '##....##',
    '##....##',
    '##.##.##',
    '##..####',
    '##...##.',
    '########',
    '.#####.#',
  ],
  K: [
    '##....##',
    '##...##.',
    '##..##..',
    '##.##...',
    '####....',
    '####....',
    '##.##...',
    '##..##..',
    '##...##.',
    '##....##',
    '##....##',
  ],
};

// 7x7 mini corner suit glyphs
const MINI_SUITS: Record<Suit, readonly string[]> = {
  0: [
    '..###..',
    '..###..',
    '##.#.##',
    '#######',
    '.##.##.',
    '...#...',
    '..###..',
  ],
  1: [
    '...#...',
    '..###..',
    '.#####.',
    '#######',
    '.#####.',
    '..###..',
    '...#...',
  ],
  2: [
    '.##.##.',
    '#######',
    '#######',
    '.#####.',
    '..###..',
    '...#...',
    '.......',
  ],
  3: [
    '...#...',
    '..###..',
    '.#####.',
    '#######',
    '#######',
    '...#...',
    '..###..',
  ],
};

// 11x11 crisp pip glyphs for center of 2..10
const PIP_SUITS: Record<Suit, readonly string[]> = {
  0: [
    '....###....',
    '...#####...',
    '...#####...',
    '.##..#..##.',
    '####.#.####',
    '###########',
    '####.#.####',
    '.##..#..##.',
    '.....#.....',
    '....###....',
    '...#####...',
  ],
  1: [
    '.....#.....',
    '....###....',
    '...#####...',
    '..#######..',
    '.#########.',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
    '....###....',
    '.....#.....',
  ],
  2: [
    '.###...###.',
    '#####.#####',
    '###########',
    '###########',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
    '....###....',
    '.....#.....',
    '...........',
  ],
  3: [
    '.....#.....',
    '....###....',
    '...#####...',
    '..#######..',
    '.#########.',
    '###########',
    '###########',
    '####.#.####',
    '.##..#..##.',
    '....###....',
    '...#####...',
  ],
};

function drawBitmap(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x0: number,
  y0: number,
  color: string,
  rotate180 = false,
): void {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  ctx.fillStyle = color;
  for (let r = 0; r < h; r++) {
    const line = rows[r]!;
    for (let c = 0; c < w; c++) {
      if (line[c] === '#') {
        const px = rotate180 ? x0 + (w - 1 - c) : x0 + c;
        const py = rotate180 ? y0 + (h - 1 - r) : y0 + r;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

function drawSuitPip(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  color: string,
  rotate180 = false,
): void {
  const rows = PIP_SUITS[suit];
  drawBitmap(ctx, rows, cx - 5, cy - 5, color, rotate180);
}

function drawLargeAcePip(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  color: string,
): void {
  if (suit === 3) {
    // Ornate original Ace of Spades pixel medallion (27x31 centered at 35,48)
    const rows = [
      '.............#.............',
      '............###............',
      '...........#####...........',
      '..........#######..........',
      '.........#########.........',
      '........###########........',
      '.......######.######.......',
      '......######...######......',
      '.....######.#.#.######.....',
      '....######..###..######....',
      '...######..#####..######...',
      '..######..###.###..######..',
      '.######..###...###..######.',
      '######..###..#..###..######',
      '#####..###..###..###..#####',
      '#####...###.###.###...#####',
      '#####....#########....#####',
      '######....#######....######',
      '.######....#####....######.',
      '..#####.....###.....#####..',
      '...####......#......####...',
      '.............#.............',
      '............###............',
      '...........#####...........',
      '..........#######..........',
      '.........#########.........',
    ];
    drawBitmap(ctx, rows, 35 - 13, 48 - 13, '#000000', false);
    return;
  }

  // Scaled 2x symmetric 11x11 pip for Clubs, Diamonds, Hearts -> 22x22 centered at (35,48)
  const base = PIP_SUITS[suit];
  ctx.fillStyle = color;
  for (let r = 0; r < base.length; r++) {
    const row = base[r]!;
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '#') {
        ctx.fillRect(24 + c * 2, 37 + r * 2, 2, 2);
      }
    }
  }
}

function rankLabel(rank: Rank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

function drawCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const label = rankLabel(rank);
  // Top-left inside x=2..10 so Waste Draw-3 (14px step) keeps rank+suit unobstructed.
  if (label === '10') {
    drawBitmap(ctx, RANK_GLYPHS['1']!, 2, 3, color, false);
    drawBitmap(ctx, RANK_GLYPHS['0']!, 6, 3, color, false);
  } else {
    drawBitmap(ctx, RANK_GLYPHS[label]!, 3, 3, color, false);
  }
  drawBitmap(ctx, MINI_SUITS[suit], 2, 12, color, false);

  // Exact 180-degree rotated bottom-right corner
  if (label === '10') {
    drawBitmap(ctx, RANK_GLYPHS['1']!, CARD_W - 2 - 3, CARD_H - 3 - 7, color, true);
    drawBitmap(ctx, RANK_GLYPHS['0']!, CARD_W - 6 - 5, CARD_H - 3 - 7, color, true);
  } else {
    drawBitmap(ctx, RANK_GLYPHS[label]!, CARD_W - 3 - 5, CARD_H - 3 - 7, color, true);
  }
  drawBitmap(ctx, MINI_SUITS[suit], CARD_W - 2 - 7, CARD_H - 12 - 7, color, true);
}

function drawLargeCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  const label = rankLabel(rank);
  // Bold top-left numeral (x=2..11) + top-right 11x11 suit (x=58..68) remain unobstructed in stacks.
  if (label === '10') {
    drawBitmap(ctx, LARGE_RANK_GLYPHS['1']!, 2, 2, color, false);
    drawBitmap(ctx, LARGE_RANK_GLYPHS['0']!, 6, 2, color, false);
  } else {
    drawBitmap(ctx, LARGE_RANK_GLYPHS[label]!, 3, 2, color, false);
  }
  drawBitmap(ctx, MINI_SUITS[suit], 3, 15, color, false);
  drawBitmap(ctx, PIP_SUITS[suit], 58, 2, color, false);

  // Exact 180-degree rotated bottom indices + bottom-left suit
  if (label === '10') {
    drawBitmap(ctx, LARGE_RANK_GLYPHS['1']!, CARD_W - 2 - 3, CARD_H - 2 - 11, color, true);
    drawBitmap(ctx, LARGE_RANK_GLYPHS['0']!, CARD_W - 6 - 6, CARD_H - 2 - 11, color, true);
  } else {
    drawBitmap(ctx, LARGE_RANK_GLYPHS[label]!, CARD_W - 3 - 8, CARD_H - 2 - 11, color, true);
  }
  drawBitmap(ctx, MINI_SUITS[suit], CARD_W - 3 - 7, CARD_H - 15 - 7, color, true);
  drawBitmap(ctx, PIP_SUITS[suit], 2, CARD_H - 2 - 11, color, true);
}

function drawNumberedPips(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  color: string,
): void {
  if (rank === 1) {
    drawLargeAcePip(ctx, suit, color);
    return;
  }

  const L = 21;
  const C = 35;
  const R = 49;
  const Y0 = 17;
  const Y1 = 37;
  const YM = 48;
  const Y3 = 59;
  const Y4 = 79;

  const placements: Array<[number, number, boolean]> = [];
  switch (rank) {
    case 2:
      placements.push([C, Y0, false], [C, Y4, true]);
      break;
    case 3:
      placements.push([C, Y0, false], [C, YM, false], [C, Y4, true]);
      break;
    case 4:
      placements.push([L, Y0, false], [R, Y0, false], [L, Y4, true], [R, Y4, true]);
      break;
    case 5:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [C, YM, false],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    case 6:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [L, YM, false],
        [R, YM, false],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    case 7:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [C, 32, false],
        [L, YM, false],
        [R, YM, false],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    case 8:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [C, 32, false],
        [L, YM, false],
        [R, YM, false],
        [C, 64, true],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    case 9:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [L, Y1, false],
        [R, Y1, false],
        [C, YM, false],
        [L, Y3, true],
        [R, Y3, true],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    case 10:
      placements.push(
        [L, Y0, false],
        [R, Y0, false],
        [C, 27, false],
        [L, Y1, false],
        [R, Y1, false],
        [L, Y3, true],
        [R, Y3, true],
        [C, 69, true],
        [L, Y4, true],
        [R, Y4, true],
      );
      break;
    default:
      break;
  }

  for (const [x, y, rot] of placements) {
    drawSuitPip(ctx, suit, x, y, color, rot);
  }
}

function drawCourtIllustration(
  ctx: CanvasRenderingContext2D,
  rank: 11 | 12 | 13,
  suit: Suit,
  suitColor: string,
): void {
  // Inner frame x=14..56 (w=43), y=12..83 (h=72)
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(15, 13, 41, 70);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  ctx.strokeRect(14.5, 12.5, 42, 71);

  const primary = suit === 1 || suit === 2 ? '#D80000' : '#1034A6';
  const secondary = suit === 1 || suit === 2 ? '#0048A8' : '#D40000';
  const gold = '#F2C100';
  const skin = '#FFE0BD';

  // Paint top half onto a 41x35 scratch canvas, then copy & rotate 180° for bottom half.
  const half = document.createElement('canvas');
  half.width = 41;
  half.height = 35;
  const hctx = half.getContext('2d')!;
  hctx.imageSmoothingEnabled = false;

  // Subtle corner motif inside royal box
  hctx.fillStyle = '#EFE8CE';
  hctx.fillRect(0, 0, 41, 35);
  hctx.fillStyle = '#FFFFFF';
  hctx.fillRect(2, 2, 37, 33);

  // Small suit pip in top-left of court box
  drawBitmap(hctx, MINI_SUITS[suit], 2, 2, suitColor, false);

  // Robe / shoulders
  hctx.fillStyle = primary;
  hctx.fillRect(10, 22, 21, 13);
  hctx.fillStyle = secondary;
  hctx.fillRect(14, 24, 13, 11);
  // Gold collar & trim
  hctx.fillStyle = gold;
  hctx.fillRect(12, 22, 17, 2);
  hctx.fillRect(19, 24, 3, 11);
  // Black outline on robe
  hctx.fillStyle = '#000000';
  hctx.fillRect(9, 22, 1, 13);
  hctx.fillRect(31, 22, 1, 13);
  hctx.fillRect(10, 21, 21, 1);

  // Head & hair
  hctx.fillStyle = skin;
  hctx.fillRect(16, 11, 9, 10);
  hctx.fillStyle = '#000000';
  hctx.fillRect(15, 11, 1, 10);
  hctx.fillRect(25, 11, 1, 10);
  hctx.fillRect(18, 14, 1, 2); // left eye
  hctx.fillRect(22, 14, 1, 2); // right eye
  hctx.fillRect(20, 16, 1, 2); // nose
  hctx.fillRect(19, 19, 3, 1); // mouth
  if (rank === 13) {
    // Beard for King
    hctx.fillStyle = '#5A3818';
    hctx.fillRect(16, 19, 9, 3);
  }
  // Hair curls
  hctx.fillStyle = rank === 12 ? '#A86218' : '#3B2814';
  hctx.fillRect(13, 11, 2, 9);
  hctx.fillRect(26, 11, 2, 9);

  // Headwear (Jack cap / Queen tiara / King crown)
  if (rank === 13) {
    hctx.fillStyle = gold;
    hctx.fillRect(14, 7, 13, 4);
    hctx.fillRect(14, 4, 2, 3);
    hctx.fillRect(19, 3, 3, 4);
    hctx.fillRect(25, 4, 2, 3);
    hctx.fillStyle = '#D80000';
    hctx.fillRect(20, 8, 1, 2);
  } else if (rank === 12) {
    hctx.fillStyle = gold;
    hctx.fillRect(15, 7, 11, 4);
    hctx.fillRect(17, 5, 2, 2);
    hctx.fillRect(22, 5, 2, 2);
    hctx.fillStyle = '#0070D0';
    hctx.fillRect(20, 7, 1, 2);
  } else {
    // Jack beret
    hctx.fillStyle = secondary;
    hctx.fillRect(13, 6, 15, 5);
    hctx.fillStyle = gold;
    hctx.fillRect(13, 9, 15, 2);
  }
  hctx.fillStyle = '#000000';
  hctx.fillRect(14, 10, 13, 1);

  // Held emblem on right side (sword / flower / halberd)
  hctx.fillStyle = '#000000';
  hctx.fillRect(34, 8, 1, 27);
  if (rank === 13) {
    hctx.fillStyle = '#A8B6C8';
    hctx.fillRect(33, 5, 3, 16);
    hctx.fillStyle = gold;
    hctx.fillRect(31, 21, 7, 2);
  } else if (rank === 12) {
    hctx.fillStyle = '#D80000';
    hctx.fillRect(32, 7, 5, 5);
    hctx.fillStyle = gold;
    hctx.fillRect(34, 9, 1, 1);
  } else {
    hctx.fillStyle = gold;
    hctx.fillRect(32, 6, 5, 4);
  }

  // Stamp top half
  ctx.drawImage(half, 15, 13);
  // Stamp 180°-rotated bottom half
  ctx.save();
  ctx.translate(15 + 41, 48 + 35);
  ctx.rotate(Math.PI);
  ctx.drawImage(half, 0, 0);
  ctx.restore();

  // Crisp center divider line
  ctx.fillStyle = '#000000';
  ctx.fillRect(15, 47, 41, 2);
  ctx.fillStyle = gold;
  ctx.fillRect(15, 47, 41, 1);
}

export function drawCardCornerIndices(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  rank: Rank,
  largePrint = false,
): void {
  const color = suit === 1 || suit === 2 ? '#FF0000' : '#000000';
  if (largePrint) {
    drawLargeCornerIndices(ctx, rank, suit, color);
  } else {
    drawCornerIndices(ctx, rank, suit, color);
  }
}

function createCardFaceSprite(
  suit: Suit,
  rank: Rank,
  largePrint = false,
): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  const color = suit === 1 || suit === 2 ? '#FF0000' : '#000000';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  if (largePrint) {
    drawLargeCornerIndices(ctx, rank, suit, color);
  } else {
    drawCornerIndices(ctx, rank, suit, color);
  }

  if (rank >= 11) {
    drawCourtIllustration(ctx, rank as 11 | 12 | 13, suit, color);
  } else {
    drawNumberedPips(ctx, rank, suit, color);
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

function drawBackFrame(
  ctx: CanvasRenderingContext2D,
  bgColor: string,
): { x: number; y: number; w: number; h: number } {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const bx = 3;
  const by = 3;
  const bw = CARD_W - 6;
  const bh = CARD_H - 6;
  ctx.fillStyle = bgColor;
  ctx.fillRect(bx, by, bw, bh);
  return { x: bx, y: by, w: bw, h: bh };
}

function createCardBackSprite(backId: number): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();

  switch (backId) {
    case 54: {
      // Azure clouds
      const { x, y, w, h } = drawBackFrame(ctx, '#1868D8');
      for (let py = 0; py < h; py++) {
        const shade = Math.floor((py / h) * 60);
        ctx.fillStyle = `rgb(${24 + shade}, ${104 + shade}, ${216 + Math.min(39, shade)})`;
        ctx.fillRect(x, y + py, w, 1);
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(12, 16, 20, 7);
      ctx.fillRect(16, 12, 12, 5);
      ctx.fillRect(36, 36, 22, 8);
      ctx.fillRect(40, 32, 14, 5);
      ctx.fillRect(14, 62, 24, 9);
      ctx.fillRect(18, 58, 14, 5);
      break;
    }
    case 55: {
      // Cyan geometric rays
      const { x, y, w, h } = drawBackFrame(ctx, '#1298B8');
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const band = (px + py) % 24 < 6;
          if (band) {
            ctx.fillStyle = '#48D4EC';
            ctx.fillRect(x + px, y + py, 1, 1);
          } else if (px % 16 === 0 || py % 16 === 0) {
            ctx.fillStyle = '#0A5A78';
            ctx.fillRect(x + px, y + py, 1, 1);
          }
        }
      }
      break;
    }
    case 60: {
      // Classic blue mosaic grid (default)
      const { x, y, w, h } = drawBackFrame(ctx, '#3890D8');
      const cols = 5;
      const rows = 6;
      const tw = Math.floor(w / cols);
      const th = Math.floor(h / rows);
      const palette = [
        '#1472C4',
        '#3EA0E4',
        '#68BBE8',
        '#9AD6F4',
        '#72BBE0',
        '#2C82C9',
      ];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = (r * 2 + c + (r >= 3 ? 1 : 0)) % palette.length;
          ctx.fillStyle = palette[idx]!;
          const cw = c === cols - 1 ? w - c * tw : tw;
          const ch = r === rows - 1 ? h - r * th : th;
          ctx.fillRect(x + c * tw, y + r * th, cw, ch);
        }
      }
      break;
    }
    case 61: {
      // Violet aurora & pearls
      const { x, y, w, h } = drawBackFrame(ctx, '#5B1A78');
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const v = Math.abs(px * 2 - py);
          if (v < 22) {
            ctx.fillStyle = '#D958F5';
            ctx.fillRect(x + px, y + py, 1, 1);
          } else if (v < 34) {
            ctx.fillStyle = '#8F28B8';
            ctx.fillRect(x + px, y + py, 1, 1);
          }
        }
      }
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#FFD0FF';
        ctx.fillRect(8 + i * 12, 78, 6, 8);
      }
      break;
    }
    case 58: {
      // Crimson geometric rosette
      const { x, y, w, h } = drawBackFrame(ctx, '#FFFFFF');
      ctx.fillStyle = '#B80018';
      ctx.fillRect(x, y + 26, w, h - 26);
      for (let r = 24; r >= 6; r -= 6) {
        ctx.fillStyle = r % 12 === 0 ? '#E01828' : '#800010';
        ctx.fillRect(35 - r, 58 - r, r * 2, r * 2);
      }
      ctx.fillStyle = '#FF90A0';
      ctx.fillRect(29, 52, 12, 12);
      break;
    }
    case 59: {
      // Palm beach horizon
      const { x, y, w, h } = drawBackFrame(ctx, '#7CC4F8');
      ctx.fillStyle = '#E8F6FF';
      ctx.fillRect(x, y + 20, w, 18);
      ctx.fillStyle = '#00B8E6';
      ctx.fillRect(x, y + 60, w, h - 60);
      ctx.fillStyle = '#F2D878';
      ctx.fillRect(x + 8, y + 56, w - 16, 6);
      // Two stylized palm silhouettes
      ctx.fillStyle = '#2B1808';
      ctx.fillRect(20, 34, 3, 24);
      ctx.fillRect(46, 30, 3, 28);
      ctx.fillStyle = '#006818';
      ctx.fillRect(12, 30, 18, 5);
      ctx.fillRect(15, 26, 12, 4);
      ctx.fillRect(38, 25, 19, 5);
      ctx.fillRect(41, 21, 13, 4);
      break;
    }
    case 56: {
      // Coral ocean butterflyfish
      const { x, y, w, h } = drawBackFrame(ctx, '#0B63B8');
      for (let py = 0; py < h; py++) {
        const g = Math.floor(110 - (py / h) * 40);
        ctx.fillStyle = `rgb(10, ${g}, 190)`;
        ctx.fillRect(x, y + py, w, 1);
      }
      // Fish body
      ctx.fillStyle = '#FF9C20';
      ctx.fillRect(20, 34, 24, 26);
      ctx.fillRect(15, 41, 6, 14);
      ctx.fillRect(44, 42, 9, 10);
      ctx.fillStyle = '#FFE878';
      ctx.fillRect(24, 37, 5, 20);
      ctx.fillRect(35, 37, 5, 20);
      ctx.fillStyle = '#000000';
      ctx.fillRect(45, 44, 2, 2);
      break;
    }
    case 57: {
      // Terracotta emerald frog
      const { x, y, w, h } = drawBackFrame(ctx, '#E86828');
      ctx.fillStyle = '#1CA818';
      ctx.fillRect(21, 36, 29, 28);
      ctx.fillRect(16, 46, 7, 16);
      ctx.fillRect(48, 46, 7, 16);
      ctx.fillStyle = '#90E840';
      ctx.fillRect(27, 46, 17, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(24, 32, 6, 6);
      ctx.fillRect(41, 32, 6, 6);
      ctx.fillStyle = '#000000';
      ctx.fillRect(26, 34, 2, 2);
      ctx.fillRect(43, 34, 2, 2);
      ctx.fillRect(29, 43, 13, 2);
      break;
    }
    case 62: {
      // Desert moonrise
      const { x, y, w, h } = drawBackFrame(ctx, '#124098');
      // Moon
      ctx.fillStyle = '#DCE8FA';
      ctx.fillRect(12, 16, 12, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(14, 18, 7, 7);
      // Dunes
      ctx.fillStyle = '#B84810';
      ctx.fillRect(x, y + 40, w, h - 40);
      ctx.fillStyle = '#882C08';
      for (let py = 46; py < h; py += 4) {
        ctx.fillRect(x, y + py, w, 1);
      }
      ctx.fillStyle = '#E87828';
      ctx.fillRect(x + 28, y + 32, w - 28, 12);
      break;
    }
    case 63: {
      // Starfield astronaut
      const { x, y, w, h } = drawBackFrame(ctx, '#0A0E18');
      ctx.fillStyle = '#2088C8';
      ctx.fillRect(x, y + 62, w, h - 62);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(12, 14, 2, 2);
      ctx.fillRect(54, 18, 2, 2);
      ctx.fillRect(16, 44, 2, 2);
      ctx.fillRect(56, 52, 2, 2);
      // Helmet & suit
      ctx.fillStyle = '#E8E8EE';
      ctx.fillRect(27, 26, 16, 14);
      ctx.fillRect(24, 41, 22, 22);
      ctx.fillStyle = '#182038';
      ctx.fillRect(30, 29, 10, 8);
      ctx.fillStyle = '#E04010';
      ctx.fillRect(30, 46, 10, 6);
      break;
    }
    case 64: {
      // Golden retro sunset stripes
      const { x, y, w, h } = drawBackFrame(ctx, '#F0A810');
      const bands = ['#C84808', '#F09010', '#FFD028', '#E06810', '#F8B818'];
      for (let py = 0; py < h; py += 5) {
        ctx.fillStyle = bands[(py / 5) % bands.length]!;
        ctx.fillRect(x, y + py, w, 4);
      }
      break;
    }
    case 65:
    default: {
      // Emerald vintage roadsters (3 stacked classic cars)
      drawBackFrame(ctx, '#009848');
      for (let i = 0; i < 3; i++) {
        const cy = 12 + i * 26;
        ctx.fillStyle = '#F2C100';
        ctx.fillRect(16, cy + 5, 39, 9);
        ctx.fillRect(24, cy + 1, 19, 5);
        ctx.fillStyle = '#B81818';
        ctx.fillRect(28, cy + 2, 7, 4);
        ctx.fillStyle = '#000000';
        ctx.fillRect(19, cy + 11, 8, 8);
        ctx.fillRect(44, cy + 11, 8, 8);
        ctx.fillStyle = '#D0D0D0';
        ctx.fillRect(22, cy + 14, 2, 2);
        ctx.fillRect(47, cy + 14, 2, 2);
      }
      break;
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

function createEmptyFoundationSprite(): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  ctx.fillStyle = '#008000';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Exact measured 8x8 dot hatch pattern on green felt
  const dots = new Set(['0,0', '2,1', '6,1', '4,3', '2,5', '6,5']);
  ctx.fillStyle = '#000000';
  for (let y = 1; y < CARD_H - 1; y++) {
    const dy = (y - 1) & 7;
    for (let x = 1; x < CARD_W - 1; x++) {
      const dx = (x - 1) & 7;
      if (dots.has(`${dx},${dy}`)) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

function createEmptyStockRecycleSprite(): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  ctx.fillStyle = '#008000';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Centered bright green ring (#00FF00), outer diameter ~57px, thickness 7px
  const cx = 35;
  const cy = 47.5;
  const rOut = 28.5;
  const rIn = 21.5;
  ctx.fillStyle = '#00FF00';
  for (let y = 6; y <= 89; y++) {
    for (let x = 4; x <= 66; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= rOut * rOut && d2 >= rIn * rIn) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

function createEmptyStockBlockedSprite(): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreenCardCanvas();
  ctx.fillStyle = '#008000';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Centered bright red diagonal X (#FF0000), bbox x=7..63, y=19..76
  ctx.fillStyle = '#FF0000';
  for (let y = 19; y <= 76; y++) {
    for (let x = 7; x <= 63; x++) {
      const u = x - 7;
      const v = y - 19;
      if (Math.abs(u - v) <= 4 || Math.abs(u + v - 56) <= 4) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  strokeCardRoundedBorder(ctx, '#000000');
  clearCardCorners(ctx);
  return canvas;
}

export interface DefaultDeckOptions {
  readonly largePrint?: boolean;
}

export function createDefaultCardAtlas(
  options: DefaultDeckOptions = {},
): CardAtlas {
  const largePrint = options.largePrint ?? false;
  const faces = new Map<number, HTMLCanvasElement>();
  for (let suit = 0; suit < 4; suit++) {
    for (let rank = 1; rank <= 13; rank++) {
      const id = suit * 13 + rank;
      faces.set(id, createCardFaceSprite(suit as Suit, rank as Rank, largePrint));
    }
  }

  const backs = new Map<number, HTMLCanvasElement>();
  for (const backId of BACK_ORDER) {
    backs.set(backId, createCardBackSprite(backId));
  }

  return {
    faces,
    backs,
    emptyFoundation: createEmptyFoundationSprite(),
    emptyStockRecycle: createEmptyStockRecycleSprite(),
    emptyStockBlocked: createEmptyStockBlockedSprite(),
    isCustom: false,
  };
}

let cachedNormalAtlas: CardAtlas | null = null;
let cachedLargeAtlas: CardAtlas | null = null;

export function getSharedDefaultCardAtlas(largePrint = false): CardAtlas {
  if (largePrint) {
    if (!cachedLargeAtlas) {
      cachedLargeAtlas = createDefaultCardAtlas({ largePrint: true });
    }
    return cachedLargeAtlas;
  }
  if (!cachedNormalAtlas) {
    cachedNormalAtlas = createDefaultCardAtlas({ largePrint: false });
  }
  return cachedNormalAtlas;
}
