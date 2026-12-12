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

export const drawAboutIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Original 16x16 pixel retro CRT monitor icon
  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 1, 14, 11);
  ctx.fillRect(5, 12, 6, 2);
  ctx.fillRect(3, 14, 10, 1);

  // Bezel
  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(2, 2, 12, 9);
  ctx.fillStyle = '#808080';
  ctx.fillRect(6, 12, 4, 2);
  ctx.fillRect(4, 14, 8, 1);

  // Dark CRT screen + warm amber shutdown lines
  ctx.fillStyle = '#121824';
  ctx.fillRect(3, 3, 10, 7);
  ctx.fillStyle = '#F09858';
  ctx.fillRect(4, 5, 8, 1);
  ctx.fillRect(5, 7, 6, 1);
};

export const drawCollineStartIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Original 16x16 pixel-art CollineOS emblem: blue sky, sun, layered hills
  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 1, 14, 14);

  // Sky
  ctx.fillStyle = '#3890D8';
  ctx.fillRect(2, 2, 12, 12);

  // Warm sun
  ctx.fillStyle = '#FFE040';
  ctx.fillRect(10, 3, 2, 2);

  // Back hill
  ctx.fillStyle = '#2EA838';
  ctx.fillRect(8, 7, 6, 7);
  ctx.fillRect(6, 8, 2, 6);
  ctx.fillRect(4, 9, 2, 5);

  // Front hill + bright ridge
  ctx.fillStyle = '#1E7E28';
  ctx.fillRect(2, 9, 7, 5);
  ctx.fillRect(9, 11, 5, 3);
  ctx.fillStyle = '#58D050';
  ctx.fillRect(2, 9, 4, 1);
  ctx.fillRect(6, 10, 3, 1);
};

export const drawFullscreenIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Original 16x16 pixel fullscreen monitor icon with four corner expand arrows
  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 1, 14, 14);

  ctx.fillStyle = '#008080';
  ctx.fillRect(2, 2, 12, 12);

  ctx.fillStyle = '#FFFFFF';
  // Top-left arrow
  ctx.fillRect(3, 3, 3, 1);
  ctx.fillRect(3, 4, 1, 2);
  ctx.fillRect(4, 4, 1, 1);
  ctx.fillRect(5, 5, 1, 1);

  // Top-right arrow
  ctx.fillRect(10, 3, 3, 1);
  ctx.fillRect(12, 4, 1, 2);
  ctx.fillRect(11, 4, 1, 1);
  ctx.fillRect(10, 5, 1, 1);

  // Bottom-left arrow
  ctx.fillRect(3, 12, 3, 1);
  ctx.fillRect(3, 10, 1, 2);
  ctx.fillRect(4, 11, 1, 1);
  ctx.fillRect(5, 10, 1, 1);

  // Bottom-right arrow
  ctx.fillRect(10, 12, 3, 1);
  ctx.fillRect(12, 10, 1, 2);
  ctx.fillRect(11, 11, 1, 1);
  ctx.fillRect(10, 10, 1, 1);
};

export const drawDisplayIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Original 16x16 desktop CRT monitor icon for Display Properties
  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 1, 14, 11);
  ctx.fillRect(5, 12, 6, 2);
  ctx.fillRect(3, 14, 10, 1);

  ctx.fillStyle = '#D4D0C8';
  ctx.fillRect(2, 2, 12, 9);
  ctx.fillStyle = '#808080';
  ctx.fillRect(6, 12, 4, 2);
  ctx.fillRect(4, 14, 8, 1);

  // Teal CRT screen with miniature card window + green LED
  ctx.fillStyle = '#008080';
  ctx.fillRect(3, 3, 10, 6);
  ctx.fillStyle = '#0A246A';
  ctx.fillRect(4, 4, 7, 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(4, 5, 7, 3);
  ctx.fillStyle = '#D80000';
  ctx.fillRect(5, 6, 2, 1);
  ctx.fillStyle = '#00E040';
  ctx.fillRect(11, 10, 2, 1);
};

export const drawCardBuilderIcon: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  // Classic white playing card silhouette
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 1, 10, 13);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(3, 2, 8, 11);

  // Crisp red heart pip inside card
  ctx.fillStyle = '#D80000';
  ctx.fillRect(5, 4, 2, 2);
  ctx.fillRect(8, 4, 2, 2);
  ctx.fillRect(5, 6, 5, 1);
  ctx.fillRect(6, 7, 3, 1);
  ctx.fillRect(7, 8, 1, 1);

  // Diagonal blue/gold paintbrush accent at bottom-right
  ctx.fillStyle = '#000000';
  ctx.fillRect(9, 11, 2, 2);
  ctx.fillRect(10, 10, 2, 2);
  ctx.fillRect(11, 9, 2, 2);
  ctx.fillRect(12, 8, 2, 2);
  ctx.fillRect(13, 7, 2, 2);

  ctx.fillStyle = '#FFE040';
  ctx.fillRect(9, 12, 1, 1);
  ctx.fillStyle = '#F09830';
  ctx.fillRect(10, 11, 1, 1);
  ctx.fillStyle = '#1868D8';
  ctx.fillRect(11, 10, 1, 1);
  ctx.fillRect(12, 9, 1, 1);
  ctx.fillRect(13, 8, 1, 1);
};
