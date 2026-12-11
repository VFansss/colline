import { createSpiderPrng } from '../../core/spider';

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

const FIREWORK_COLORS = [
  '#FFFF55',
  '#FF5555',
  '#55FFFF',
  '#FF55FF',
  '#55FF55',
  '#FFFFFF',
  '#FFA838',
] as const;

export interface CelebrationHandle {
  stop: () => void;
}

/**
 * Original procedural Canvas 2D fireworks celebration displayed on winning Spider.
 */
export function startSpiderCelebration(
  canvas: HTMLCanvasElement,
  tableW: number,
  tableH: number,
  drawBackground: () => void,
  onComplete: () => void,
): CelebrationHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onComplete();
    return { stop: () => {} };
  }

  const rng = createSpiderPrng((Date.now() ^ 0x57494e) | 0);
  const sparks: FireworkSpark[] = [];
  let stopped = false;
  let rafId = 0;
  const startTime = performance.now();
  let lastBurstAt = -1000;
  const totalDurationMs = 4200;

  const spawnBurst = () => {
    const cx = 80 + rng.nextInt(Math.max(100, tableW - 160));
    const cy = 60 + rng.nextInt(Math.max(80, Math.floor(tableH * 0.55)));
    const colorA = FIREWORK_COLORS[rng.nextInt(FIREWORK_COLORS.length)]!;
    const colorB = FIREWORK_COLORS[rng.nextInt(FIREWORK_COLORS.length)]!;
    const count = 34;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + ((rng.nextUint32() & 0xff) / 255) * 0.18;
      const speed = 1.6 + ((rng.nextUint32() & 0xff) / 255) * 3.4;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: 0,
        maxLife: 42 + rng.nextInt(26),
        color: i % 2 === 0 ? colorA : colorB,
      });
    }
  };

  const step = (now: number) => {
    if (stopped) {
      return;
    }

    const elapsed = now - startTime;
    if (elapsed < totalDurationMs - 900 && elapsed - lastBurstAt >= 430) {
      lastBurstAt = elapsed;
      spawnBurst();
    }

    drawBackground();

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]!;
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.075;
      s.vx *= 0.985;
      s.life += 1;

      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }

      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      const px = Math.round(s.x);
      const py = Math.round(s.y);
      ctx.fillRect(px - 1, py - 1, 3, 3);
      ctx.fillRect(px, py, 2, 2);
      ctx.restore();
    }

    if (elapsed >= totalDurationMs && sparks.length === 0) {
      stopped = true;
      onComplete();
      return;
    }

    rafId = requestAnimationFrame(step);
  };

  rafId = requestAnimationFrame(step);

  return {
    stop: () => {
      if (!stopped) {
        stopped = true;
        cancelAnimationFrame(rafId);
      }
    },
  };
}
