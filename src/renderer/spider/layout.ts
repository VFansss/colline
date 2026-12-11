import {
  isMovableRun,
  type SpiderCard,
  type SpiderGameState,
} from '../../core/spider';

export const SPIDER_CARD_W = 71;
export const SPIDER_CARD_H = 96;
export const SPIDER_MIN_LOGICAL_W = 784;
export const SPIDER_MIN_LOGICAL_H = 520;
export const SPIDER_TOP_Y = 10;
export const SPIDER_BOTTOM_MARGIN = 10;
export const SCORE_BOX_W = 200;
export const SCORE_BOX_H = 96;
export const STOCK_DX = 12;
export const COMPLETED_DX = 14;
export const TABLEAU_DEFAULT_DY_DOWN = 8;
export const TABLEAU_DEFAULT_DY_UP = 24;
export const DRAG_DY_UP = 22;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface SpiderTableauCardLayout {
  readonly index: number;
  readonly card: SpiderCard;
  readonly faceUp: boolean;
  readonly rect: Rect;
}

export interface SpiderTableauColumnLayout {
  readonly col: number;
  readonly baseRect: Rect;
  readonly cards: readonly SpiderTableauCardLayout[];
  readonly dropRect: Rect;
  readonly dyDown: number;
  readonly dyUp: number;
}

export interface SpiderStockLayout {
  readonly dealsRemaining: number;
  readonly piles: readonly Rect[];
  readonly hitRect: Rect | null;
}

export interface SpiderCompletedLayout {
  readonly piles: readonly Rect[];
}

export interface SpiderTableLayout {
  readonly tableW: number;
  readonly tableH: number;
  readonly gap: number;
  readonly bottomY: number;
  readonly colXs: readonly number[];
  readonly tableau: readonly SpiderTableauColumnLayout[];
  readonly scoreBox: Rect;
  readonly stock: SpiderStockLayout;
  readonly completed: SpiderCompletedLayout;
}

export type SpiderHitTarget =
  | {
      readonly zone: 'stock';
      readonly rect: Rect;
    }
  | {
      readonly zone: 'tableau';
      readonly col: number;
      readonly cardIndex: number;
      readonly faceUp: boolean;
      readonly isTop: boolean;
      readonly movable: boolean;
      readonly rect: Rect;
    };

export interface SpiderDropMatch {
  readonly toCol: number;
  readonly highlightRect: Rect;
  readonly area: number;
}

export function computeSpiderGap(tableW: number): number {
  return Math.max(
    4,
    Math.floor((Math.floor(tableW) - 10 * SPIDER_CARD_W) / 11),
  );
}

export function computeSpiderColX(col: number, gap: number): number {
  return gap + col * (SPIDER_CARD_W + gap);
}

export function computeSpiderColumnSpacings(
  downCount: number,
  upCount: number,
  maxStackH: number,
): { readonly dyDown: number; readonly dyUp: number } {
  if (downCount + upCount <= 0) {
    return {
      dyDown: TABLEAU_DEFAULT_DY_DOWN,
      dyUp: TABLEAU_DEFAULT_DY_UP,
    };
  }

  const naturalH =
    downCount * TABLEAU_DEFAULT_DY_DOWN +
    upCount * TABLEAU_DEFAULT_DY_UP +
    SPIDER_CARD_H;

  if (naturalH <= maxStackH) {
    return {
      dyDown: TABLEAU_DEFAULT_DY_DOWN,
      dyUp: TABLEAU_DEFAULT_DY_UP,
    };
  }

  const avail = Math.max(0, maxStackH - SPIDER_CARD_H);

  if (upCount === 0) {
    const dyDown = Math.max(
      2,
      Math.min(TABLEAU_DEFAULT_DY_DOWN, Math.floor(avail / downCount)),
    );
    return { dyDown, dyUp: TABLEAU_DEFAULT_DY_UP };
  }

  const candidateUp = Math.floor(
    (avail - downCount * TABLEAU_DEFAULT_DY_DOWN) / upCount,
  );
  if (candidateUp >= 10) {
    return {
      dyDown: TABLEAU_DEFAULT_DY_DOWN,
      dyUp: Math.min(TABLEAU_DEFAULT_DY_UP, candidateUp),
    };
  }

  const naturalSteps =
    downCount * TABLEAU_DEFAULT_DY_DOWN + upCount * TABLEAU_DEFAULT_DY_UP;
  const ratio = naturalSteps > 0 ? avail / naturalSteps : 1;
  let dyDown = Math.max(
    2,
    Math.min(
      TABLEAU_DEFAULT_DY_DOWN,
      Math.floor(TABLEAU_DEFAULT_DY_DOWN * ratio),
    ),
  );
  let dyUp = Math.max(
    6,
    Math.min(
      TABLEAU_DEFAULT_DY_UP,
      Math.floor((avail - downCount * dyDown) / upCount),
    ),
  );

  if (downCount * dyDown + upCount * dyUp > avail && dyDown > 2) {
    dyDown = Math.max(
      2,
      Math.floor((avail - upCount * dyUp) / Math.max(1, downCount)),
    );
  }

  return { dyDown, dyUp };
}

export function computeSpiderLayout(
  tableW: number,
  tableH: number,
  state: SpiderGameState,
): SpiderTableLayout {
  const w = Math.floor(tableW);
  const h = Math.floor(tableH);
  const gap = computeSpiderGap(w);
  const colXs: number[] = [];
  for (let c = 0; c < 10; c++) {
    colXs.push(computeSpiderColX(c, gap));
  }

  const bottomY = Math.max(
    SPIDER_TOP_Y + SPIDER_CARD_H + 24,
    h - SPIDER_CARD_H - SPIDER_BOTTOM_MARGIN,
  );
  const maxBottomY = bottomY - 12;
  const maxStackH = Math.max(SPIDER_CARD_H, maxBottomY - SPIDER_TOP_Y);

  const tableau: SpiderTableauColumnLayout[] = [];
  for (let col = 0; col < 10; col++) {
    const tx = colXs[col]!;
    const pile = state.tableau[col] ?? [];
    const baseRect: Rect = {
      x: tx,
      y: SPIDER_TOP_Y,
      w: SPIDER_CARD_W,
      h: SPIDER_CARD_H,
    };

    if (pile.length === 0) {
      tableau.push({
        col,
        baseRect,
        cards: [],
        dropRect: baseRect,
        dyDown: TABLEAU_DEFAULT_DY_DOWN,
        dyUp: TABLEAU_DEFAULT_DY_UP,
      });
      continue;
    }

    let downCount = 0;
    let upCount = 0;
    for (let i = 0; i < pile.length - 1; i++) {
      if (pile[i]!.faceUp) {
        upCount += 1;
      } else {
        downCount += 1;
      }
    }

    const { dyDown, dyUp } = computeSpiderColumnSpacings(
      downCount,
      upCount,
      maxStackH,
    );

    const cards: SpiderTableauCardLayout[] = [];
    let y = SPIDER_TOP_Y;
    for (let i = 0; i < pile.length; i++) {
      const item = pile[i]!;
      cards.push({
        index: i,
        card: item.card,
        faceUp: item.faceUp,
        rect: {
          x: tx,
          y,
          w: SPIDER_CARD_W,
          h: SPIDER_CARD_H,
        },
      });
      y += item.faceUp ? dyUp : dyDown;
    }

    tableau.push({
      col,
      baseRect,
      cards,
      dropRect: cards[cards.length - 1]!.rect,
      dyDown,
      dyUp,
    });
  }

  const scoreBox: Rect = {
    x: Math.floor((w - SCORE_BOX_W) / 2),
    y: bottomY,
    w: SCORE_BOX_W,
    h: SCORE_BOX_H,
  };

  const dealsRemaining = Math.floor(state.stock.length / 10);
  const stockPiles: Rect[] = [];
  const rightColX = colXs[9]!;
  for (let i = 0; i < dealsRemaining; i++) {
    stockPiles.push({
      x: rightColX - i * STOCK_DX,
      y: bottomY,
      w: SPIDER_CARD_W,
      h: SPIDER_CARD_H,
    });
  }
  const stockHitRect: Rect | null =
    stockPiles.length > 0
      ? {
          x: stockPiles[stockPiles.length - 1]!.x,
          y: bottomY,
          w: rightColX + SPIDER_CARD_W - stockPiles[stockPiles.length - 1]!.x,
          h: SPIDER_CARD_H,
        }
      : null;

  const completedPiles: Rect[] = [];
  const leftColX = colXs[0]!;
  for (let i = 0; i < state.completedRuns.length; i++) {
    completedPiles.push({
      x: leftColX + i * COMPLETED_DX,
      y: bottomY,
      w: SPIDER_CARD_W,
      h: SPIDER_CARD_H,
    });
  }

  return {
    tableW: w,
    tableH: h,
    gap,
    bottomY,
    colXs,
    tableau,
    scoreBox,
    stock: {
      dealsRemaining,
      piles: stockPiles,
      hitRect: stockHitRect,
    },
    completed: {
      piles: completedPiles,
    },
  };
}

export function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

export function overlapArea(a: Rect, b: Rect): number {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 <= x0 || y1 <= y0) {
    return 0;
  }
  return (x1 - x0) * (y1 - y0);
}

export function hitTestSpiderTable(
  layout: SpiderTableLayout,
  state: SpiderGameState,
  x: number,
  y: number,
): SpiderHitTarget | null {
  if (layout.stock.hitRect && pointInRect(x, y, layout.stock.hitRect)) {
    const topPile =
      layout.stock.piles[layout.stock.piles.length - 1] ?? layout.stock.hitRect;
    return {
      zone: 'stock',
      rect: topPile,
    };
  }

  for (let col = 0; col < layout.tableau.length; col++) {
    const colLayout = layout.tableau[col]!;
    const colCards = state.tableau[col] ?? [];
    for (let i = colLayout.cards.length - 1; i >= 0; i--) {
      const cl = colLayout.cards[i]!;
      if (pointInRect(x, y, cl.rect)) {
        return {
          zone: 'tableau',
          col,
          cardIndex: cl.index,
          faceUp: cl.faceUp,
          isTop: i === colLayout.cards.length - 1,
          movable: isMovableRun(colCards, cl.index),
          rect: cl.rect,
        };
      }
    }
  }

  return null;
}

export function findBestSpiderDropTarget(
  layout: SpiderTableLayout,
  dragRect: Rect,
  fromCol: number,
  canDropOnCol: (toCol: number) => boolean,
): SpiderDropMatch | null {
  let best: SpiderDropMatch | null = null;
  for (let toCol = 0; toCol < layout.tableau.length; toCol++) {
    if (toCol === fromCol || !canDropOnCol(toCol)) {
      continue;
    }
    const targetRect = layout.tableau[toCol]!.dropRect;
    const area = overlapArea(dragRect, targetRect);
    if (area > 0 && (!best || area > best.area)) {
      best = {
        toCol,
        highlightRect: targetRect,
        area,
      };
    }
  }
  return best;
}
