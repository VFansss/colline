import type { Attachment } from 'svelte/attachments';

// Original 16x16 pixel-art naval mine icon with dark outline and metallic shading.
const ICON_PIXELS: readonly string[] = [
  '.......OO.......',
  '.......OO.......',
  '..O...OMMO...O..',
  '...O.OMMMMO.O...',
  '....OMMMMMMO....',
  '...OMWWMMMMMO...',
  '..OOMWWMMDDDD...',
  '.OOOMMMMMDDDDDO.',
  '..OOMMMMDDDDDO..',
  '...OMMMDDDDDO...',
  '....OMDDDDDO....',
  '...O.ODDDDO.O...',
  '..O...ODDO...O..',
  '.......OO.......',
  '.......OO.......',
  '................',
];

const PALETTE: Readonly<Record<string, string>> = {
  O: '#101418',
  M: '#9AA4B4',
  D: '#545C68',
  W: '#FFFFFF',
};

export const drawMinesweeperIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  for (let y = 0; y < ICON_PIXELS.length; y++) {
    const row = ICON_PIXELS[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      const color = PALETTE[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
};
