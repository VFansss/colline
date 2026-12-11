import type { Card, GameState, PileLocation } from '../../core/solitaire';

export const LAYOUT_CARD_W = 71;
export const LAYOUT_CARD_H = 96;
export const LAYOUT_MIN_GAP = 11;
export const LAYOUT_TOP_Y = 5;
export const LAYOUT_TABLEAU_Y = 107; // 5 + 96 + 6
export const TABLEAU_DY_DOWN = 3;
export const TABLEAU_DY_UP = 15;
export const WASTE_FAN_DX = 14;
export const WASTE_FAN_DY = 1;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface StockLayout {
  readonly baseRect: Rect;
  readonly stackSteps: number;
  readonly topRect: Rect;
  readonly layerRects: readonly Rect[];
}

export interface WasteCardLayout {
  readonly card: Card;
  readonly rect: Rect;
  readonly isTop: boolean;
}

export interface WasteLayout {
  readonly baseRect: Rect;
  readonly underStackRects: readonly Rect[];
  readonly visibleCards: readonly WasteCardLayout[];
  readonly topRect: Rect;
}

export interface FoundationLayout {
  readonly index: 0 | 1 | 2 | 3;
  readonly baseRect: Rect;
  readonly stackSteps: number;
  readonly layerRects: readonly Rect[];
  readonly topRect: Rect;
}

export interface TableauCardLayout {
  readonly index: number;
  readonly card: Card;
  readonly faceUp: boolean;
  readonly rect: Rect;
}

export interface TableauColumnLayout {
  readonly col: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly baseRect: Rect;
  readonly cards: readonly TableauCardLayout[];
  readonly dropRect: Rect;
}

export interface TableLayout {
  readonly tableW: number;
  readonly tableH: number;
  readonly gap: number;
  readonly colXs: readonly [number, number, number, number, number, number, number];
  readonly stock: StockLayout;
  readonly waste: WasteLayout;
  readonly foundations: readonly [
    FoundationLayout,
    FoundationLayout,
    FoundationLayout,
    FoundationLayout,
  ];
  readonly tableau: readonly [
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
  ];
}

export type HitTarget =
  | { readonly zone: 'stock'; readonly rect: Rect }
  | { readonly zone: 'waste'; readonly rect: Rect; readonly card: Card }
  | {
      readonly zone: 'foundation';
      readonly index: 0 | 1 | 2 | 3;
      readonly rect: Rect;
      readonly card?: Card;
    }
  | {
      readonly zone: 'tableau';
      readonly index: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      readonly cardIndex: number;
      readonly faceUp: boolean;
      readonly isTop: boolean;
      readonly rect: Rect;
    };

export function computeGap(tableW: number): number {
  return Math.max(
    LAYOUT_MIN_GAP,
    Math.floor((Math.floor(tableW) - 7 * LAYOUT_CARD_W) / 8),
  );
}

export function computeColX(col: number, gap: number): number {
  return gap + col * (LAYOUT_CARD_W + gap);
}

export function stockStackSteps(count: number): number {
  if (count <= 0) {
    return 0;
  }
  return Math.floor((count - 1) / 10);
}

export function foundationStackSteps(count: number): number {
  if (count <= 0) {
    return 0;
  }
  return Math.floor((count - 1) / 4);
}

function buildStepLayers(
  baseX: number,
  baseY: number,
  steps: number,
): Rect[] {
  const rects: Rect[] = [];
  for (let s = 0; s <= steps; s++) {
    rects.push({
      x: baseX + s * 2,
      y: baseY + s,
      w: LAYOUT_CARD_W,
      h: LAYOUT_CARD_H,
    });
  }
  return rects;
}

/**
 * Computes the waste pile stack and fan geometry for a given visible fan count.
 */
export function computeWasteLayout(
  baseRect: Rect,
  waste: readonly Card[],
  wasteVisibleCount: number,
): WasteLayout {
  const wasteLen = waste.length;
  const visCount =
    wasteLen === 0
      ? 0
      : Math.max(1, Math.min(wasteLen, wasteVisibleCount || 1));
  const hiddenCount = wasteLen - visCount;
  const underSteps = hiddenCount > 0 ? stockStackSteps(hiddenCount) : 0;
  const underStackRects: Rect[] = [];
  for (let s = 0; s < underSteps; s++) {
    underStackRects.push({
      x: baseRect.x + s * 2,
      y: baseRect.y + s,
      w: LAYOUT_CARD_W,
      h: LAYOUT_CARD_H,
    });
  }

  const fanStartX = baseRect.x + underSteps * 2;
  const fanStartY = baseRect.y + underSteps;

  const visibleCards: WasteCardLayout[] = [];
  const startIdx = wasteLen - visCount;
  for (let k = 0; k < visCount; k++) {
    const card = waste[startIdx + k]!;
    visibleCards.push({
      card,
      rect: {
        x: fanStartX + k * WASTE_FAN_DX,
        y: fanStartY + k * WASTE_FAN_DY,
        w: LAYOUT_CARD_W,
        h: LAYOUT_CARD_H,
      },
      isTop: k === visCount - 1,
    });
  }

  return {
    baseRect,
    underStackRects,
    visibleCards,
    topRect:
      visibleCards.length > 0
        ? visibleCards[visibleCards.length - 1]!.rect
        : baseRect,
  };
}

/**
 * Resolves the rendered waste pile while its top card is actively dragged,
 * revealing the card underneath whenever only one fanned card was visible.
 */
export function resolveWasteRenderLayout(
  wasteLayout: WasteLayout,
  waste: readonly Card[],
  isDraggingWasteTop: boolean,
): WasteLayout {
  if (!isDraggingWasteTop || waste.length === 0) {
    return wasteLayout;
  }
  if (wasteLayout.visibleCards.length > 1) {
    const remainingVisible = wasteLayout.visibleCards
      .slice(0, -1)
      .map((vc, idx, arr) => ({
        ...vc,
        isTop: idx === arr.length - 1,
      }));
    return {
      baseRect: wasteLayout.baseRect,
      underStackRects: wasteLayout.underStackRects,
      visibleCards: remainingVisible,
      topRect:
        remainingVisible[remainingVisible.length - 1]?.rect ??
        wasteLayout.baseRect,
    };
  }
  return computeWasteLayout(wasteLayout.baseRect, waste.slice(0, -1), 1);
}

export function computeTableLayout(
  tableW: number,
  tableH: number,
  state: GameState,
): TableLayout {
  const w = Math.floor(tableW);
  const h = Math.floor(tableH);
  const gap = computeGap(w);
  const colXs = [
    computeColX(0, gap),
    computeColX(1, gap),
    computeColX(2, gap),
    computeColX(3, gap),
    computeColX(4, gap),
    computeColX(5, gap),
    computeColX(6, gap),
  ] as const;

  // Stock (col 0, y = 5)
  const stockSteps = stockStackSteps(state.stock.length);
  const stockLayers = buildStepLayers(colXs[0], LAYOUT_TOP_Y, stockSteps);
  const stock: StockLayout = {
    baseRect: {
      x: colXs[0],
      y: LAYOUT_TOP_Y,
      w: LAYOUT_CARD_W,
      h: LAYOUT_CARD_H,
    },
    stackSteps: stockSteps,
    topRect: stockLayers[stockLayers.length - 1]!,
    layerRects: stockLayers,
  };

  // Waste (col 1, y = 5)
  const wasteBase: Rect = {
    x: colXs[1],
    y: LAYOUT_TOP_Y,
    w: LAYOUT_CARD_W,
    h: LAYOUT_CARD_H,
  };
  const waste = computeWasteLayout(
    wasteBase,
    state.waste,
    state.wasteVisibleCount,
  );

  // Foundations (cols 3..6, y = 5)
  const foundations = ([0, 1, 2, 3] as const).map((idx) => {
    const fx = colXs[3 + idx]!;
    const pile = state.foundations[idx];
    const baseRect: Rect = {
      x: fx,
      y: LAYOUT_TOP_Y,
      w: LAYOUT_CARD_W,
      h: LAYOUT_CARD_H,
    };
    const steps = foundationStackSteps(pile.length);
    const layerRects =
      pile.length > 0 ? buildStepLayers(fx, LAYOUT_TOP_Y, steps) : [];
    const topRect =
      layerRects.length > 0 ? layerRects[layerRects.length - 1]! : baseRect;
    return {
      index: idx,
      baseRect,
      stackSteps: steps,
      layerRects,
      topRect,
    };
  }) as unknown as readonly [
    FoundationLayout,
    FoundationLayout,
    FoundationLayout,
    FoundationLayout,
  ];

  // Tableau (cols 0..6, y = 107)
  const maxBottomY = Math.max(LAYOUT_TABLEAU_Y + LAYOUT_CARD_H, h - 4);
  const tableau = ([0, 1, 2, 3, 4, 5, 6] as const).map((col) => {
    const tx = colXs[col];
    const pile = state.tableau[col];
    const baseRect: Rect = {
      x: tx,
      y: LAYOUT_TABLEAU_Y,
      w: LAYOUT_CARD_W,
      h: LAYOUT_CARD_H,
    };

    if (pile.length === 0) {
      return {
        col,
        baseRect,
        cards: [],
        dropRect: baseRect,
      };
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

    let dyDown = TABLEAU_DY_DOWN;
    let dyUp = TABLEAU_DY_UP;
    const defaultTotal =
      LAYOUT_TABLEAU_Y + downCount * dyDown + upCount * dyUp + LAYOUT_CARD_H;

    if (defaultTotal > maxBottomY && upCount + downCount > 0) {
      const avail = maxBottomY - LAYOUT_TABLEAU_Y - LAYOUT_CARD_H;
      if (upCount > 0) {
        const candidateUp = Math.floor(
          (avail - downCount * dyDown) / upCount,
        );
        if (candidateUp >= 10) {
          dyUp = candidateUp;
        } else {
          dyDown = Math.max(2, Math.floor(avail / (downCount + upCount * 3)));
          dyUp = Math.max(
            6,
            Math.floor((avail - downCount * dyDown) / upCount),
          );
        }
      }
    }

    const cards: TableauCardLayout[] = [];
    let y = LAYOUT_TABLEAU_Y;
    for (let i = 0; i < pile.length; i++) {
      const item = pile[i]!;
      cards.push({
        index: i,
        card: item.card,
        faceUp: item.faceUp,
        rect: {
          x: tx,
          y,
          w: LAYOUT_CARD_W,
          h: LAYOUT_CARD_H,
        },
      });
      y += item.faceUp ? dyUp : dyDown;
    }

    return {
      col,
      baseRect,
      cards,
      dropRect: cards[cards.length - 1]!.rect,
    };
  }) as unknown as readonly [
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
    TableauColumnLayout,
  ];

  return {
    tableW: w,
    tableH: h,
    gap,
    colXs,
    stock,
    waste,
    foundations,
    tableau,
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

export function hitTestTable(
  layout: TableLayout,
  state: GameState,
  x: number,
  y: number,
): HitTarget | null {
  // 1. Tableau columns (check front-most card first)
  for (let col = 0; col < 7; col++) {
    const colLayout = layout.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6];
    for (let i = colLayout.cards.length - 1; i >= 0; i--) {
      const cl = colLayout.cards[i]!;
      if (pointInRect(x, y, cl.rect)) {
        return {
          zone: 'tableau',
          index: col as 0 | 1 | 2 | 3 | 4 | 5 | 6,
          cardIndex: cl.index,
          faceUp: cl.faceUp,
          isTop: i === colLayout.cards.length - 1,
          rect: cl.rect,
        };
      }
    }
  }

  // 2. Waste top playable card
  if (layout.waste.visibleCards.length > 0 && state.waste.length > 0) {
    const topWaste =
      layout.waste.visibleCards[layout.waste.visibleCards.length - 1]!;
    if (pointInRect(x, y, topWaste.rect)) {
      return {
        zone: 'waste',
        rect: topWaste.rect,
        card: topWaste.card,
      };
    }
  }

  // 3. Foundations
  for (let idx = 0; idx < 4; idx++) {
    const f = layout.foundations[idx as 0 | 1 | 2 | 3];
    const pile = state.foundations[idx as 0 | 1 | 2 | 3];
    if (pointInRect(x, y, f.topRect)) {
      return {
        zone: 'foundation',
        index: idx as 0 | 1 | 2 | 3,
        rect: f.topRect,
        card: pile.length > 0 ? pile[pile.length - 1] : undefined,
      };
    }
  }

  // 4. Stock (hit either base or top stack rect)
  if (
    pointInRect(x, y, layout.stock.topRect) ||
    pointInRect(x, y, layout.stock.baseRect)
  ) {
    return {
      zone: 'stock',
      rect: layout.stock.topRect,
    };
  }

  return null;
}

export interface DropMatch {
  readonly target: PileLocation;
  readonly highlightRect: Rect;
  readonly area: number;
}

export function findBestDropTarget(
  layout: TableLayout,
  dragRect: Rect,
  from: PileLocation,
  movingCount: number,
  canMove: (from: PileLocation, to: PileLocation) => boolean,
): DropMatch | null {
  let best: DropMatch | null = null;

  if (movingCount === 1) {
    for (let i = 0; i < 4; i++) {
      const target: PileLocation = {
        zone: 'foundation',
        index: i as 0 | 1 | 2 | 3,
      };
      if (!canMove(from, target)) {
        continue;
      }
      const fRect = layout.foundations[i as 0 | 1 | 2 | 3].topRect;
      const area = overlapArea(dragRect, fRect);
      if (area > 0 && (!best || area > best.area)) {
        best = { target, highlightRect: fRect, area };
      }
    }
  }

  for (let col = 0; col < 7; col++) {
    const target: PileLocation = {
      zone: 'tableau',
      index: col as 0 | 1 | 2 | 3 | 4 | 5 | 6,
    };
    if (!canMove(from, target)) {
      continue;
    }
    const tRect = layout.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6].dropRect;
    const area = overlapArea(dragRect, tRect);
    if (area > 0 && (!best || area > best.area)) {
      best = { target, highlightRect: tRect, area };
    }
  }

  return best;
}
