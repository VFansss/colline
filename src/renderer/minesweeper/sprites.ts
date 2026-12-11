import type { CellState, GameStatus } from '../../core/minesweeper';
import { formatCounterDigits } from '../../core/minesweeper';
import {
  LED_DIGIT_H,
  LED_DIGIT_W,
  TILE_SIZE,
  type MinesweeperLayout,
} from './layout';
import type { HazardKind, MinesweeperPalette } from './theme';

export type SmileyMood = 'idle' | 'pressed' | 'ouch' | 'cool' | 'dead';

type SegmentKey = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

const DIGIT_SEGMENTS: Readonly<Record<string, readonly SegmentKey[]>> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'c', 'd'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
  '-': ['g'],
};

const SEGMENT_PIXELS: Readonly<Record<SegmentKey, readonly [number, number][]>> =
  buildSegmentPixels();

function buildSegmentPixels(): Record<SegmentKey, [number, number][]> {
  const map: Record<SegmentKey, [number, number][]> = {
    a: [],
    b: [],
    c: [],
    d: [],
    e: [],
    f: [],
    g: [],
  };

  // Horizontal beveled bars (a: y=1..3, d: y=19..21, g: y=10..12)
  for (let row = 0; row < 3; row++) {
    for (let x = 2 + row; x <= 10 - row; x++) {
      map.a.push([x, 1 + row]);
      map.d.push([x, 21 - row]);
    }
  }
  for (let x = 3; x <= 9; x++) {
    map.g.push([x, 10], [x, 12]);
  }
  for (let x = 2; x <= 10; x++) {
    map.g.push([x, 11]);
  }

  // Vertical beveled bars (f/b: y=2..10, e/c: y=12..20)
  for (let col = 0; col < 3; col++) {
    for (let y = 2 + col; y <= 10 - col; y++) {
      map.f.push([1 + col, y]);
      map.b.push([11 - col, y]);
    }
    for (let y = 12 + col; y <= 20 - col; y++) {
      map.e.push([1 + col, y]);
      map.c.push([11 - col, y]);
    }
  }

  return map;
}

export function drawMiteredBevel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  thickness: number,
  topLeft: string,
  bottomRight: string,
  cornerSurface: string,
): void {
  for (let i = 0; i < thickness; i++) {
    const spanW = w - 1 - 2 * i;
    const spanH = h - 1 - 2 * i;
    if (spanW <= 0 || spanH <= 0) {
      break;
    }

    ctx.fillStyle = topLeft;
    ctx.fillRect(x + i, y + i, spanW, 1);
    ctx.fillRect(x + i, y + i, 1, spanH);

    ctx.fillStyle = bottomRight;
    ctx.fillRect(x + w - 1 - i, y + i + 1, 1, spanH);
    ctx.fillRect(x + i + 1, y + h - 1 - i, spanW, 1);

    ctx.fillStyle = cornerSurface;
    ctx.fillRect(x + w - 1 - i, y + i, 1, 1);
    ctx.fillRect(x + i, y + h - 1 - i, 1, 1);
  }
}

function drawBitmap(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rows: readonly string[],
  colors: Readonly<Record<string, string>>,
): void {
  for (let y = 0; y < rows.length; y++) {
    const line = rows[y]!;
    for (let x = 0; x < line.length; x++) {
      const ch = line[x]!;
      const col = colors[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
}

const DIGIT_BITMAPS: Readonly<Record<number, readonly string[]>> = {
  1: [
    '......XX......',
    '.....XXX......',
    '....XXXX......',
    '...XXXXX......',
    '.....XXX......',
    '.....XXX......',
    '.....XXX......',
    '.....XXX......',
    '...XXXXXXX....',
    '...XXXXXXX....',
  ],
  2: [
    '..XXXXXXXX....',
    '.XXXXXXXXXX...',
    '.XXX....XXX...',
    '........XXX...',
    '......XXXX....',
    '....XXXXX.....',
    '..XXXXX.......',
    '.XXXX.........',
    '.XXXXXXXXXX...',
    '.XXXXXXXXXX...',
  ],
  3: [
    '.XXXXXXXXX....',
    '.XXXXXXXXXX...',
    '........XXX...',
    '........XXX...',
    '....XXXXXX....',
    '....XXXXXX....',
    '........XXX...',
    '........XXX...',
    '.XXXXXXXXXX...',
    '.XXXXXXXXX....',
  ],
  4: [
    '......XXXX....',
    '.....XXXXX....',
    '....XXXXXX....',
    '...XXX.XXX....',
    '..XXX..XXX....',
    '.XXXXXXXXXXX..',
    '.XXXXXXXXXXX..',
    '.......XXX....',
    '.......XXX....',
    '.......XXX....',
  ],
  5: [
    '.XXXXXXXXXX...',
    '.XXXXXXXXXX...',
    '.XXX..........',
    '.XXX..........',
    '.XXXXXXXXX....',
    '........XXX...',
    '........XXX...',
    '........XXX...',
    '.XXXXXXXXXX...',
    '.XXXXXXXXX....',
  ],
  6: [
    '..XXXXXXXX....',
    '.XXXXXXXXX....',
    '.XXX..........',
    '.XXX..........',
    '.XXXXXXXXX....',
    '.XXX....XXX...',
    '.XXX....XXX...',
    '.XXX....XXX...',
    '.XXXXXXXXXX...',
    '..XXXXXXXX....',
  ],
  7: [
    '.XXXXXXXXXXX..',
    '.XXXXXXXXXXX..',
    '........XXXX..',
    '.......XXXX...',
    '......XXXX....',
    '.....XXXX.....',
    '....XXXX......',
    '....XXX.......',
    '....XXX.......',
    '....XXX.......',
  ],
  8: [
    '..XXXXXXXX....',
    '.XXXXXXXXXX...',
    '.XXX....XXX...',
    '.XXX....XXX...',
    '..XXXXXXXX....',
    '..XXXXXXXX....',
    '.XXX....XXX...',
    '.XXX....XXX...',
    '.XXXXXXXXXX...',
    '..XXXXXXXX....',
  ],
};

const FLAG_BITMAP: readonly string[] = [
  '....CC......',
  '..CCCC......',
  '.CCCCC......',
  '..CCCC......',
  '....CC......',
  '.....P......',
  '.....P......',
  '...PPPP.....',
  '.PPPPPPPP...',
  '.PPPPPPPP...',
];

const QUESTION_BITMAP: readonly string[] = [
  '...QQQQ.....',
  '..QQ..QQ....',
  '..QQ..QQ....',
  '......QQ....',
  '.....QQ.....',
  '....QQ......',
  '....QQ......',
  '............',
  '....QQ......',
  '....QQ......',
];

const MINE_BITMAP: readonly string[] = [
  '......B......',
  '......B......',
  '..B.BBBBB.B..',
  '...BBBBBBB...',
  '..BBHHBBBBB..',
  '..BBHHBBBBB..',
  'BBBBBBBBBBBBB',
  '..BBBBBBBBB..',
  '..BBBBBBBBB..',
  '...BBBBBBB...',
  '..B.BBBBB.B..',
  '......B......',
  '......B......',
];

const FLOWER_BITMAP: readonly string[] = [
  '.............',
  '....BBBBB....',
  '...BAABAAB...',
  '..BBAABAABB..',
  '.BAABABABAAB.',
  '.BAAABHBAAAB.',
  '.BBBBHHHBBBB.',
  '.BAAABHBAAAB.',
  '.BAABABABAAB.',
  '..BBAABAABB..',
  '...BAABAAB...',
  '....BBBBB....',
  '.............',
];

const WRONG_CROSS_BITMAP: readonly string[] = [
  'XX.........XX',
  '.XX.......XX.',
  '..XX.....XX..',
  '...XX...XX...',
  '....XX.XX....',
  '.....XXX.....',
  '.....XXX.....',
  '....XX.XX....',
  '...XX...XX...',
  '..XX.....XX..',
  '.XX.......XX.',
  'XX.........XX',
];

const SMILEY_FACE_SHAPES: Readonly<Record<SmileyMood, readonly string[]>> = {
  idle: [
    '......OOOOO......',
    '....OOYYYYYOO....',
    '...OYYYYYYYYYO...',
    '..OYYYYYYYYYYYO..',
    '.OYYYYYYYYYYYYYO.',
    '.OYYYOOYYYOOYYYO.',
    'OYYYYOOYYYOOYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYOYYYYYYYOYYYO',
    '.OYYYOYYYYYOYYYO.',
    '.OYYYYOOOOOYYYYO.',
    '..OYYYYYYYYYYYO..',
    '...OYYYYYYYYYO...',
    '....OOYYYYYOO....',
    '......OOOOO......',
  ],
  pressed: [
    '......OOOOO......',
    '....OOYYYYYOO....',
    '...OYYYYYYYYYO...',
    '..OYYYYYYYYYYYO..',
    '.OYYYYYYYYYYYYYO.',
    '.OYYYOOYYYOOYYYO.',
    'OYYYYOOYYYOOYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYOYYYYYYYOYYYO',
    '.OYYYOYYYYYOYYYO.',
    '.OYYYYOOOOOYYYYO.',
    '..OYYYYYYYYYYYO..',
    '...OYYYYYYYYYO...',
    '....OOYYYYYOO....',
    '......OOOOO......',
  ],
  ouch: [
    '......OOOOO......',
    '....OOYYYYYOO....',
    '...OYYYYYYYYYO...',
    '..OYYYYYYYYYYYO..',
    '.OYYYOYYYYYOYYYO.',
    '.OYYOOOYYYOOOYYO.',
    'OYYYYOYYYYYOYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYOOOYYYYYYO',
    'OYYYYYOYYYOYYYYYO',
    'OYYYYYOYYYOYYYYYO',
    '.OYYYYOYYYOYYYYO.',
    '.OYYYYYOOOYYYYYO.',
    '..OYYYYYYYYYYYO..',
    '...OYYYYYYYYYO...',
    '....OOYYYYYOO....',
    '......OOOOO......',
  ],
  cool: [
    '......OOOOO......',
    '....OOYYYYYOO....',
    '...OYYYYYYYYYO...',
    '..OYYYYYYYYYYYO..',
    '.OYYYYYYYYYYYYYO.',
    '.OYYOOOOOOOOOYYO.',
    'OYYOOOOOOOOOOYYYO',
    'OOYOOOOOYOOOOOYOO',
    'OYYYOOOYAYOOOYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYOYYYYYYYOYYYO',
    '.OYYYOYYYYYOYYYO.',
    '.OYYYYOOOOOYYYYO.',
    '..OYYYYYYYYYYYO..',
    '...OYYYYYYYYYO...',
    '....OOYYYYYOO....',
    '......OOOOO......',
  ],
  dead: [
    '......OOOOO......',
    '....OOYYYYYOO....',
    '...OYYYYYYYYYO...',
    '..OYYYYYYYYYYYO..',
    '.OYYOYOYYYOYOYYO.',
    '.OYYYOYYYYYOYYYO.',
    'OYYYOYOYYYOYOYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYYYYYYYYYYYO',
    'OYYYYYOOOOOYYYYYO',
    '.OYYYOYYYYYOYYYO.',
    '.OYYOYYYYYYYOYYO.',
    '..OYYYYYYYYYYYO..',
    '...OYYYYYYYYYO...',
    '....OOYYYYYOO....',
    '......OOOOO......',
  ],
};

export function drawBoardChrome(
  ctx: CanvasRenderingContext2D,
  layout: MinesweeperLayout,
  palette: MinesweeperPalette,
): void {
  const { canvasW, canvasH } = layout;

  // Main surface
  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Outer 3px top & left highlight
  ctx.fillStyle = palette.bevelLight;
  ctx.fillRect(0, 0, canvasW, 3);
  ctx.fillRect(0, 0, 3, canvasH);

  // Header sunken 2px bezel
  drawMiteredBevel(
    ctx,
    layout.headerRect.x,
    layout.headerRect.y,
    layout.headerRect.w,
    layout.headerRect.h,
    2,
    palette.bevelDark,
    palette.bevelLight,
    palette.surface,
  );

  // Board sunken 3px bezel
  drawMiteredBevel(
    ctx,
    layout.boardBezelRect.x,
    layout.boardBezelRect.y,
    layout.boardBezelRect.w,
    layout.boardBezelRect.h,
    3,
    palette.bevelDark,
    palette.bevelLight,
    palette.surface,
  );
}

export function drawLedDisplay(
  ctx: CanvasRenderingContext2D,
  bezelX: number,
  bezelY: number,
  bezelW: number,
  bezelH: number,
  value: number,
  palette: MinesweeperPalette,
): void {
  drawMiteredBevel(
    ctx,
    bezelX,
    bezelY,
    bezelW,
    bezelH,
    1,
    palette.bevelDark,
    palette.bevelLight,
    palette.surface,
  );

  const digits = formatCounterDigits(value);
  const innerX = bezelX + 1;
  const innerY = bezelY + 1;

  for (let i = 0; i < 3; i++) {
    const dx = innerX + i * LED_DIGIT_W;
    const dy = innerY;
    const ch = digits[i] ?? '0';
    const active = DIGIT_SEGMENTS[ch] ?? [];

    ctx.fillStyle = palette.ledBg;
    ctx.fillRect(dx, dy, LED_DIGIT_W, LED_DIGIT_H);

    const drawOff =
      palette.ledOffA !== palette.ledBg || palette.ledOffB !== palette.ledBg;

    for (const segKey of ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const) {
      const isLit = active.includes(segKey);
      if (!isLit && !drawOff) {
        continue;
      }
      const coords = SEGMENT_PIXELS[segKey];
      if (isLit) {
        ctx.fillStyle = palette.ledOn;
        for (const [px, py] of coords) {
          ctx.fillRect(dx + px, dy + py, 1, 1);
        }
      } else {
        for (const [px, py] of coords) {
          ctx.fillStyle =
            (px + py) % 2 === 0 ? palette.ledOffA : palette.ledOffB;
          ctx.fillRect(dx + px, dy + py, 1, 1);
        }
      }
    }
  }
}

export function drawSmileyButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mood: SmileyMood,
  palette: MinesweeperPalette,
): void {
  // 26x26 button outer 1px dark ring (with mitered surface corner pixels)
  ctx.fillStyle = palette.surface;
  ctx.fillRect(x, y, 26, 26);

  ctx.fillStyle = palette.bevelDark;
  ctx.fillRect(x, y, 25, 1);
  ctx.fillRect(x, y, 1, 25);
  ctx.fillRect(x + 25, y + 1, 1, 25);
  ctx.fillRect(x + 1, y + 25, 25, 1);

  ctx.fillStyle = palette.smileyBtnBg;
  ctx.fillRect(x + 1, y + 1, 24, 24);

  if (mood === 'pressed') {
    ctx.fillStyle = palette.bevelDark;
    ctx.fillRect(x + 1, y + 1, 24, 1);
    ctx.fillRect(x + 1, y + 1, 1, 24);
  } else {
    drawMiteredBevel(
      ctx,
      x + 1,
      y + 1,
      24,
      24,
      2,
      palette.bevelLight,
      palette.bevelDark,
      palette.smileyBtnBg,
    );
  }

  const faceOffset = mood === 'pressed' ? 1 : 0;
  const shape = SMILEY_FACE_SHAPES[mood];
  drawBitmap(ctx, x + 4 + faceOffset, y + 4 + faceOffset, shape, {
    O: palette.smileyOutline,
    Y: palette.smileyFace,
    A: palette.smileyFace,
  });
}

function drawFlatTileBase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bgColor: string,
  gridColor: string,
): void {
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = gridColor;
  ctx.fillRect(x, y, TILE_SIZE, 1);
  ctx.fillRect(x, y, 1, TILE_SIZE);
}

function drawRaisedTileBase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  palette: MinesweeperPalette,
  useSolidMarkBg: boolean,
): void {
  if (
    !useSolidMarkBg &&
    palette.hiddenCheckerA !== palette.hiddenCheckerB
  ) {
    for (let dy = 2; dy < 14; dy++) {
      for (let dx = 2; dx < 14; dx++) {
        ctx.fillStyle =
          (dx + dy) % 2 === 0
            ? palette.hiddenCheckerA
            : palette.hiddenCheckerB;
        ctx.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  } else {
    ctx.fillStyle = useSolidMarkBg ? palette.markTileBg : palette.hiddenCheckerA;
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  }

  drawMiteredBevel(
    ctx,
    x,
    y,
    TILE_SIZE,
    TILE_SIZE,
    2,
    palette.bevelLight,
    palette.bevelDark,
    palette.surface,
  );
}

export function drawCellTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: CellState,
  gameStatus: GameStatus,
  isPressedPreview: boolean,
  hazardKind: HazardKind,
  palette: MinesweeperPalette,
): void {
  const hazardBitmap = hazardKind === 'flower' ? FLOWER_BITMAP : MINE_BITMAP;

  // Loss reveal of wrong flag: flat tile + hazard + diagonal red cross
  if (gameStatus === 'lost' && cell.mark === 'flag' && !cell.hasMine) {
    drawFlatTileBase(ctx, x, y, palette.revealedBg, palette.gridLine);
    drawBitmap(ctx, x + 2, y + 2, hazardBitmap, {
      B: palette.hazardBody,
      A: palette.hazardAccent,
      H: palette.hazardHighlight,
    });
    drawBitmap(ctx, x + 2, y + 3, WRONG_CROSS_BITMAP, {
      X: palette.wrongCross,
    });
    return;
  }

  if (!cell.revealed) {
    if (isPressedPreview && cell.mark !== 'flag') {
      drawFlatTileBase(ctx, x, y, palette.revealedBg, palette.gridLine);
      if (cell.mark === 'question') {
        drawBitmap(ctx, x + 2, y + 3, QUESTION_BITMAP, {
          Q: palette.questionMark,
        });
      }
      return;
    }

    const hasMark = cell.mark !== 'none';
    drawRaisedTileBase(ctx, x, y, palette, hasMark);
    if (cell.mark === 'flag') {
      drawBitmap(ctx, x + 2, y + 3, FLAG_BITMAP, {
        C: palette.flagCloth,
        P: palette.flagPole,
      });
    } else if (cell.mark === 'question') {
      drawBitmap(ctx, x + 2, y + 3, QUESTION_BITMAP, {
        Q: palette.questionMark,
      });
    }
    return;
  }

  if (cell.hasMine) {
    if (cell.exploded) {
      drawFlatTileBase(ctx, x, y, palette.hazardExplodedBg, palette.gridLine);
      drawBitmap(ctx, x + 2, y + 2, hazardBitmap, {
        B: palette.hazardExplodedBody,
        A: palette.hazardExplodedAccent,
        H:
          palette.hazardExplodedBody === palette.hazardHighlight
            ? palette.hazardExplodedBg
            : palette.hazardHighlight,
      });
    } else {
      drawFlatTileBase(ctx, x, y, palette.revealedBg, palette.gridLine);
      drawBitmap(ctx, x + 2, y + 2, hazardBitmap, {
        B: palette.hazardBody,
        A: palette.hazardAccent,
        H: palette.hazardHighlight,
      });
    }
    return;
  }

  drawFlatTileBase(ctx, x, y, palette.revealedBg, palette.gridLine);
  if (cell.adjacentMines >= 1 && cell.adjacentMines <= 8) {
    const numBitmap = DIGIT_BITMAPS[cell.adjacentMines];
    const numColor = palette.numbers[cell.adjacentMines - 1];
    if (numBitmap && numColor) {
      drawBitmap(ctx, x + 1, y + 3, numBitmap, { X: numColor });
    }
  }
}
