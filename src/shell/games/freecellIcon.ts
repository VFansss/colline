import type { Attachment } from 'svelte/attachments';

/**
 * Original 16x16 pixel-art crowned king icon for the FreeCell titlebar and taskbar.
 */
export const drawFreecellIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Crown outline and gold peaks
  ctx.fillStyle = '#000000';
  ctx.fillRect(3, 1, 10, 5);
  ctx.fillStyle = '#FFFF00';
  ctx.fillRect(4, 2, 2, 3);
  ctx.fillRect(7, 1, 2, 4);
  ctx.fillRect(10, 2, 2, 3);
  ctx.fillRect(4, 4, 8, 2);
  ctx.fillStyle = '#FF0000';
  ctx.fillRect(7, 4, 2, 1);

  // Face, hair & white beard
  ctx.fillStyle = '#000000';
  ctx.fillRect(3, 6, 10, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(4, 6, 2, 4);
  ctx.fillRect(10, 6, 2, 4);
  ctx.fillStyle = '#FFCC99';
  ctx.fillRect(6, 6, 4, 4);
  ctx.fillStyle = '#000000';
  ctx.fillRect(6, 7, 1, 1);
  ctx.fillRect(9, 7, 1, 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(5, 9, 6, 3);

  // Royal crimson tunic
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 12, 12, 4);
  ctx.fillStyle = '#C00000';
  ctx.fillRect(3, 13, 10, 3);
  ctx.fillStyle = '#FFFF00';
  ctx.fillRect(7, 13, 2, 3);
};
