import type { Attachment } from 'svelte/attachments';

export const drawSolitaireIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 2, 9, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(2, 3, 7, 10);
  ctx.fillStyle = '#FF0000';
  ctx.fillRect(4, 5, 3, 3);

  ctx.fillStyle = '#000000';
  ctx.fillRect(6, 4, 9, 11);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(7, 5, 7, 9);
  ctx.fillStyle = '#000000';
  ctx.fillRect(10, 8, 2, 3);
  ctx.fillRect(9, 9, 4, 2);
};

export const drawGlobeIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Original 16x16 pixel globe icon
  ctx.fillStyle = '#000000';
  ctx.fillRect(4, 1, 8, 14);
  ctx.fillRect(2, 3, 12, 10);
  ctx.fillRect(1, 5, 14, 6);

  ctx.fillStyle = '#3890D8';
  ctx.fillRect(5, 2, 6, 12);
  ctx.fillRect(3, 4, 10, 8);
  ctx.fillRect(2, 6, 12, 4);

  // Continents
  ctx.fillStyle = '#2CA828';
  ctx.fillRect(4, 4, 3, 4);
  ctx.fillRect(5, 8, 2, 3);
  ctx.fillRect(9, 3, 3, 3);
  ctx.fillRect(8, 7, 4, 4);

  // Highlight
  ctx.fillStyle = '#9AD6F4';
  ctx.fillRect(4, 3, 2, 1);
};
