export type KingExpression = 'left' | 'right' | 'win' | 'warn';

const KING_SIZE = 32;

function createOffscreenKingCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = KING_SIZE;
  canvas.height = KING_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D context for king sprite');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function drawBaseKing(
  ctx: CanvasRenderingContext2D,
  expression: KingExpression,
): void {
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Crown silhouette (centered, 3 points)
  px(9, 2, 2, 2, '#000000');
  px(15, 1, 2, 3, '#000000');
  px(21, 2, 2, 2, '#000000');
  px(8, 4, 16, 6, '#000000');
  px(9, 4, 2, 4, '#FFFF00');
  px(15, 2, 2, 6, '#FFFF00');
  px(21, 4, 2, 4, '#FFFF00');
  px(9, 6, 14, 3, '#FFFF00');
  // Crown band + gems
  px(8, 9, 16, 2, '#000000');
  px(9, 9, 14, 1, '#D8A000');
  px(11, 7, 2, 2, '#FF0000');
  px(15, 7, 2, 2, '#00C000');
  px(19, 7, 2, 2, '#FF0000');

  // Hair & sideburns (#FFFFFF with #000000 outline)
  px(7, 11, 18, 12, '#000000');
  px(8, 11, 3, 9, '#FFFFFF');
  px(21, 11, 3, 9, '#FFFFFF');

  // Face skin
  px(11, 11, 10, 9, '#FFCC99');

  // White beard & mustache
  px(10, 17, 12, 6, '#FFFFFF');
  px(12, 22, 8, 2, '#FFFFFF');
  px(14, 23, 4, 1, '#000000');

  // Royal crimson & gold shoulders/tunic
  px(4, 22, 24, 9, '#000000');
  px(5, 23, 22, 8, '#C00000');
  // ermine collar
  px(8, 22, 16, 3, '#FFFFFF');
  px(10, 23, 1, 1, '#000000');
  px(15, 23, 2, 1, '#000000');
  px(21, 23, 1, 1, '#000000');
  // gold trim stripes
  px(7, 25, 2, 6, '#FFFF00');
  px(23, 25, 2, 6, '#FFFF00');
  px(15, 25, 2, 6, '#FFFF00');
  px(12, 26, 2, 1, '#FFFF00');
  px(18, 26, 2, 1, '#FFFF00');

  // Facial features by expression
  if (expression === 'left') {
    px(12, 13, 2, 2, '#000000');
    px(17, 13, 2, 2, '#000000');
    px(13, 15, 2, 2, '#D89060'); // nose slightly left
    px(13, 19, 4, 1, '#000000'); // mouth
  } else if (expression === 'right') {
    px(13, 13, 2, 2, '#000000');
    px(18, 13, 2, 2, '#000000');
    px(17, 15, 2, 2, '#D89060'); // nose slightly right
    px(15, 19, 4, 1, '#000000'); // mouth
  } else if (expression === 'win') {
    // Joyful eyes + wide grin + sparkles
    px(12, 13, 2, 2, '#000000');
    px(18, 13, 2, 2, '#000000');
    px(15, 15, 2, 2, '#D89060');
    px(13, 18, 1, 1, '#000000');
    px(18, 18, 1, 1, '#000000');
    px(14, 19, 4, 1, '#FF0000');
    px(3, 4, 3, 1, '#FFFF00');
    px(4, 3, 1, 3, '#FFFF00');
    px(26, 4, 3, 1, '#FFFF00');
    px(27, 3, 1, 3, '#FFFF00');
  } else {
    // Warn: wide surprised eyes + frown
    px(11, 13, 3, 2, '#FFFFFF');
    px(18, 13, 3, 2, '#FFFFFF');
    px(12, 13, 1, 2, '#000000');
    px(19, 13, 1, 2, '#000000');
    px(15, 15, 2, 2, '#D89060');
    px(14, 19, 4, 1, '#000000');
    px(13, 20, 1, 1, '#000000');
    px(18, 20, 1, 1, '#000000');
  }
}

export function createKingSprites(): Record<KingExpression, HTMLCanvasElement> {
  const expressions: readonly KingExpression[] = ['left', 'right', 'win', 'warn'];
  const result = {} as Record<KingExpression, HTMLCanvasElement>;
  for (const expr of expressions) {
    const { canvas, ctx } = createOffscreenKingCanvas();
    drawBaseKing(ctx, expr);
    result[expr] = canvas;
  }
  return result;
}
