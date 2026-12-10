import { CARD_H, CARD_W, type CardAtlas } from './atlas';
import type { TableLayout } from './layout';
import type { GameState } from '../../core/solitaire';

interface CascadeRunner {
  stop(): void;
}

export function startWinCascade(
  displayCanvas: HTMLCanvasElement,
  tableW: number,
  tableH: number,
  state: GameState,
  layout: TableLayout,
  atlas: CardAtlas,
  onComplete: () => void,
): CascadeRunner {
  const trailCanvas = document.createElement('canvas');
  trailCanvas.width = tableW;
  trailCanvas.height = tableH;
  const tctx = trailCanvas.getContext('2d');
  const dctx = displayCanvas.getContext('2d');
  if (!tctx || !dctx) {
    onComplete();
    return { stop: () => {} };
  }
  tctx.imageSmoothingEnabled = false;
  dctx.imageSmoothingEnabled = false;

  // Snapshot starting state (felt + foundation tops) into persistent trail buffer
  tctx.fillStyle = '#008000';
  tctx.fillRect(0, 0, tableW, tableH);
  for (let f = 0; f < 4; f++) {
    const fl = layout.foundations[f as 0 | 1 | 2 | 3];
    const pile = state.foundations[f as 0 | 1 | 2 | 3];
    if (pile.length > 0) {
      const top = pile[pile.length - 1]!;
      const sprite = atlas.faces.get(top.id);
      if (sprite) {
        tctx.drawImage(sprite, fl.topRect.x, fl.topRect.y);
      }
    } else {
      tctx.drawImage(atlas.emptyFoundation, fl.baseRect.x, fl.baseRect.y);
    }
  }

  // Build K -> A sequence cycling across the 4 foundations
  const queue: Array<{ cardId: number; startX: number; startY: number }> = [];
  for (let idx = 12; idx >= 0; idx--) {
    for (let f = 0; f < 4; f++) {
      const pile = state.foundations[f as 0 | 1 | 2 | 3];
      const card = pile[idx];
      if (card) {
        const fl = layout.foundations[f as 0 | 1 | 2 | 3];
        queue.push({
          cardId: card.id,
          startX: fl.topRect.x,
          startY: fl.topRect.y,
        });
      }
    }
  }

  let stopped = false;
  let rafId = 0;
  let qIdx = 0;
  let curX = 0;
  let curY = 0;
  let vx = 0;
  let vy = 0;
  let curSprite: HTMLCanvasElement | undefined;
  let lastTime = performance.now();

  const spawnNext = (): boolean => {
    while (qIdx < queue.length) {
      const item = queue[qIdx++]!;
      const sprite = atlas.faces.get(item.cardId);
      if (!sprite) continue;
      curSprite = sprite;
      curX = item.startX;
      curY = item.startY;
      const dir = Math.random() < 0.65 ? -1 : 1;
      vx = dir * (2.5 + Math.random() * 4.0);
      vy = -(1 + Math.random() * 5.0);
      return true;
    }
    return false;
  };

  if (!spawnNext()) {
    onComplete();
    return { stop: () => {} };
  }

  const floorY = Math.max(0, tableH - CARD_H);

  const step = (now: number): void => {
    if (stopped) return;
    const dt = Math.min(2.5, Math.max(0.25, (now - lastTime) / 16.6667));
    lastTime = now;

    vy += 0.55 * dt;
    curX += vx * dt;
    curY += vy * dt;

    if (curY >= floorY) {
      curY = floorY;
      vy = -Math.abs(vy) * 0.8;
      if (Math.abs(vy) < 4.5) {
        vy = -4.5;
      }
    }

    if (curSprite) {
      tctx.drawImage(curSprite, Math.round(curX), Math.round(curY));
    }

    dctx.imageSmoothingEnabled = false;
    dctx.drawImage(trailCanvas, 0, 0);

    if (curX < -CARD_W || curX > tableW) {
      if (!spawnNext()) {
        stopped = true;
        onComplete();
        return;
      }
    }

    rafId = requestAnimationFrame(step);
  };

  rafId = requestAnimationFrame(step);

  return {
    stop(): void {
      if (!stopped) {
        stopped = true;
        cancelAnimationFrame(rafId);
      }
    },
  };
}
