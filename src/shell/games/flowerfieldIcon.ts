import type { Attachment } from 'svelte/attachments';

// Original 16x16 pixel-art golden daisy rosette icon for Prato fiorito / Flower Field.
const ICON_PIXELS: readonly string[] = [
  '................',
  '.....OOOOO......',
  '....OWYOYYO.....',
  '...OYWYOYYGO....',
  '..OWOYYOYYOGO...',
  '.OWYYOYOYOYGGO..',
  '.OYYYYOCOYGGGO..',
  '.OOOOOCBCOOOOO..',
  '.OYYYYOCOYGGGO..',
  '.OYYYOYOYOYGGO..',
  '..OGOYYOYYOGO...',
  '...OGYYOYYGO....',
  '....OGYOGGO.....',
  '.....OOOOO......',
  '................',
  '................',
];

const PALETTE: Readonly<Record<string, string>> = {
  O: '#800000',
  Y: '#FFFF00',
  W: '#FFF9B0',
  G: '#E8A800',
  C: '#000080',
  B: '#4860C8',
};

export const drawFlowerfieldIcon: Attachment<HTMLCanvasElement> = (canvas) => {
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
