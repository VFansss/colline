import type { Attachment } from 'svelte/attachments';

/**
 * Original 16x16 pixel-art icon for Spider: crisp card backdrop + dark spider silhouette.
 */
export const drawSpiderIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Subtle green felt frame border + white card background
  ctx.fillStyle = '#008000';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 1, 12, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(3, 2, 10, 12);

  // Spider body & head
  ctx.fillStyle = '#181818';
  ctx.fillRect(6, 5, 4, 3);
  ctx.fillRect(5, 8, 6, 4);
  // Red pixel accent on abdomen
  ctx.fillStyle = '#D00000';
  ctx.fillRect(7, 9, 2, 2);

  // Eight legs
  ctx.fillStyle = '#181818';
  // Left legs
  ctx.fillRect(4, 4, 2, 1);
  ctx.fillRect(3, 5, 1, 1);
  ctx.fillRect(4, 6, 2, 1);
  ctx.fillRect(3, 7, 1, 1);
  ctx.fillRect(4, 9, 1, 1);
  ctx.fillRect(3, 10, 1, 1);
  ctx.fillRect(4, 11, 1, 1);
  ctx.fillRect(3, 12, 1, 1);
  // Right legs
  ctx.fillRect(10, 4, 2, 1);
  ctx.fillRect(12, 5, 1, 1);
  ctx.fillRect(10, 6, 2, 1);
  ctx.fillRect(12, 7, 1, 1);
  ctx.fillRect(11, 9, 1, 1);
  ctx.fillRect(12, 10, 1, 1);
  ctx.fillRect(11, 11, 1, 1);
  ctx.fillRect(12, 12, 1, 1);
};
