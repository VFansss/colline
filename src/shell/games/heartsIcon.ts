import type { Attachment } from 'svelte/attachments';

/**
 * Original 16x16 pixel-art heart icon for Cuori / Hearts.
 */
export const drawHeartsIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  const shape = [
    '................',
    '..####....####..',
    '.#RRRR#..#RRRR#.',
    '#RRRRRR##RRRRRR#',
    '#RWWRRRRRRRRRRR#',
    '#RWRRRRRRRRRRRR#',
    '#RRRRRRRRRRRRRD#',
    '.#RRRRRRRRRRRD#.',
    '..#RRRRRRRRRD#..',
    '...#RRRRRRRD#...',
    '....#RRRRRD#....',
    '.....#RRRD#.....',
    '......#RD#......',
    '.......##.......',
    '................',
    '................',
  ];

  const palette: Record<string, string> = {
    '#': '#000000',
    R: '#E01020',
    W: '#FF9098',
    D: '#980010',
  };

  for (let y = 0; y < shape.length; y++) {
    const row = shape[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
};
