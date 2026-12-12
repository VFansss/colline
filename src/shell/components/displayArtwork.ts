import type { Attachment } from 'svelte/attachments';

export interface MonitorPreviewOptions {
  readonly largeCards: boolean;
  readonly defaultMaximized: boolean;
}

const MINI_CARD_GLYPHS: Record<'A' | '7' | 'K', readonly string[]> = {
  A: ['.###.', '##.##', '#####', '##.##', '##.##'],
  '7': ['#####', '...##', '..##.', '.##..', '.##..'],
  K: ['##.##', '####.', '###..', '####.', '##.##'],
};

const TINY_WORD_GLYPHS: Record<string, readonly string[]> = {
  P: ['####.', '#...#', '####.', '#....', '#....', '#....', '#....'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
};

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let r = 0; r < rows.length; r++) {
    const line = rows[r]!;
    for (let c = 0; c < line.length; c++) {
      if (line[c] === '#') {
        ctx.fillRect(x + c, y + r, 1, 1);
      }
    }
  }
}

function drawPreviewCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rank: 'A' | '7' | 'K',
  color: string,
  largeCards: boolean,
): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

  if (largeCards) {
    drawGlyph(ctx, MINI_CARD_GLYPHS[rank], x + 3, y + 3, color);
    // Corner suit square + bold center pip
    ctx.fillStyle = color;
    ctx.fillRect(x + w - 6, y + 3, 3, 3);
    ctx.fillRect(x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) - 1, 5, 5);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, 2, 3);
    ctx.fillRect(x + Math.floor(w / 2) - 1, y + Math.floor(h / 2), 2, 2);
  }
}

export function drawMonitorPreview(
  canvas: HTMLCanvasElement,
  options: MonitorPreviewOptions,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // CRT Stand base pedestal
  ctx.fillStyle = '#404040';
  ctx.fillRect(42, 146, 100, 3);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(44, 141, 96, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(44, 141, 96, 1);
  ctx.fillStyle = '#808080';
  ctx.fillRect(44, 146, 96, 1);

  // CRT Stand neck + tilt hinge shadow
  ctx.fillStyle = '#808080';
  ctx.fillRect(62, 130, 60, 11);
  ctx.fillStyle = '#B8B4AC';
  ctx.fillRect(65, 132, 54, 9);
  ctx.fillStyle = '#404040';
  ctx.fillRect(62, 130, 60, 3);

  // Lower monitor chin with bevel and green LED indicator
  ctx.fillStyle = '#000000';
  ctx.fillRect(28, 120, 128, 11);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(29, 120, 126, 9);
  ctx.fillStyle = '#808080';
  ctx.fillRect(29, 128, 126, 1);
  ctx.fillRect(118, 122, 10, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(119, 123, 8, 2);
  ctx.fillStyle = '#00E840';
  ctx.fillRect(110, 123, 4, 3);

  // Outer beige CRT bezel
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(12, 6, 160, 1);
  ctx.fillRect(12, 6, 1, 114);
  ctx.fillStyle = '#000000';
  ctx.fillRect(171, 6, 1, 114);
  ctx.fillRect(12, 119, 160, 1);
  ctx.fillStyle = '#808080';
  ctx.fillRect(170, 7, 1, 112);
  ctx.fillRect(13, 118, 158, 1);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(13, 7, 157, 111);

  // Recessed dark screen bevel
  ctx.fillStyle = '#808080';
  ctx.fillRect(20, 14, 144, 1);
  ctx.fillRect(20, 14, 1, 98);
  ctx.fillStyle = '#404040';
  ctx.fillRect(21, 15, 142, 1);
  ctx.fillRect(21, 15, 1, 96);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(163, 14, 1, 98);
  ctx.fillRect(20, 111, 144, 1);

  // Live CRT Screen area (x=22, y=16, w=140, h=95)
  const sx = 22;
  const sy = 16;
  const sw = 140;
  const sh = 95;
  ctx.fillStyle = '#008080';
  ctx.fillRect(sx, sy, sw, sh);

  // Mini taskbar
  const tbH = 8;
  const tbY = sy + sh - tbH;
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(sx, tbY, sw, tbH);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(sx, tbY, sw, 1);
  ctx.fillStyle = '#808080';
  ctx.fillRect(sx + 2, tbY + 2, 18, 5);
  ctx.fillStyle = '#008000';
  ctx.fillRect(sx + 4, tbY + 3, 3, 3);

  // Live preview window frame inside screen
  const winX = options.defaultMaximized ? sx : sx + 17;
  const winY = options.defaultMaximized ? sy : sy + 8;
  const winW = options.defaultMaximized ? sw : 106;
  const winH = options.defaultMaximized ? sh - tbH : 70;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(winX, winY, winW, winH);
  ctx.fillStyle = '#404040';
  ctx.fillRect(winX + winW - 1, winY, 1, winH);
  ctx.fillRect(winX, winY + winH - 1, winW, 1);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(winX + 1, winY + 1, winW - 2, winH - 2);

  // Title bar inside mini window
  ctx.fillStyle = '#0A246A';
  ctx.fillRect(winX + 2, winY + 2, winW - 4, 7);
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(winX + winW - 8, winY + 3, 5, 5);

  // Green felt inside mini window
  const feltX = winX + 2;
  const feltY = winY + 10;
  const feltW = winW - 4;
  const feltH = winH - 12;
  ctx.fillStyle = '#008000';
  ctx.fillRect(feltX, feltY, feltW, feltH);

  // 3 preview playing cards demonstrating small vs Jumbo-Index Large Cards
  const cardW = options.largeCards ? 23 : 14;
  const cardH = options.largeCards ? 33 : 20;
  const gap = options.largeCards ? 6 : 5;
  const rowW = cardW * 3 + gap * 2;
  const startX = feltX + Math.floor((feltW - rowW) / 2);
  const startY = feltY + Math.floor((feltH - cardH) / 2);

  drawPreviewCard(ctx, startX, startY, cardW, cardH, 'A', '#D80000', options.largeCards);
  drawPreviewCard(
    ctx,
    startX + cardW + gap,
    startY + (options.largeCards ? 3 : 2),
    cardW,
    cardH,
    '7',
    '#000000',
    options.largeCards,
  );
  drawPreviewCard(
    ctx,
    startX + (cardW + gap) * 2,
    startY,
    cardW,
    cardH,
    'K',
    '#D80000',
    options.largeCards,
  );
}

export const drawPowerSunLogo: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = 40;
  const cy = 41;
  const r = 36;

  // Classic arched efficiency dome with sky blue and rolling emerald hills
  for (let y = 3; y <= cy; y++) {
    for (let x = 2; x <= 78; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) {
        const hillY = 27 + Math.round(Math.sin((x - 10) * 0.14) * 4);
        ctx.fillStyle = y >= hillY ? '#20A820' : '#0020D0';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Rolling darker hill highlight band
  for (let x = 8; x <= 72; x++) {
    const hillY = 31 + Math.round(Math.cos((x - 20) * 0.16) * 3);
    const dx = x - cx;
    for (let y = hillY; y <= cy; y++) {
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) {
        ctx.fillStyle = '#187E18';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Sunburst rays + glowing Power Sun orb on right side
  const sx = 58;
  const sy = 17;
  const rays: readonly [number, number][] = [
    [-11, -3],
    [-10, 4],
    [-8, -8],
    [0, -11],
    [8, -8],
    [10, -2],
    [9, 5],
    [3, 9],
    [-4, 9],
  ];
  ctx.fillStyle = '#FF9C00';
  for (const [rx, ry] of rays) {
    ctx.fillRect(sx + rx, sy + ry, 2, 2);
  }
  ctx.fillStyle = '#FFE418';
  ctx.fillRect(sx - 5, sy - 5, 11, 11);
  ctx.fillRect(sx - 6, sy - 3, 13, 7);
  ctx.fillRect(sx - 3, sy - 6, 7, 13);
  ctx.fillStyle = '#FFF9A8';
  ctx.fillRect(sx - 3, sy - 3, 7, 7);

  // Foreground badge lettering: "POWER SUN" with 1px navy drop shadow
  const drawWord = (
    letters: readonly string[],
    startX: number,
    y: number,
  ): void => {
    letters.forEach((ch, i) => {
      const glyph = TINY_WORD_GLYPHS[ch];
      if (!glyph) return;
      const gx = startX + i * 6;
      drawGlyph(ctx, glyph, gx + 1, y + 1, '#000048');
      drawGlyph(ctx, glyph, gx, y, '#FFE828');
    });
  };
  drawWord(['P', 'O', 'W', 'E', 'R'], 9, 22);
  drawWord(['S', 'U', 'N'], 38, 31);
};
