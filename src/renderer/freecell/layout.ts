import type {
  Card,
  CascadeIndex,
  FreeCellIndex,
  GameState,
  HomeCellIndex,
  PileLocation,
} from '../../core/freecell';
import { CARD_H, CARD_W, overlapArea, pointInRect, type Rect } from '../solitaire';

export type { Rect };
export { overlapArea, pointInRect };

export const FREECELL_DEFAULT_W = 624;
export const FREECELL_DEFAULT_H = 421;
export const TOP_ROW_Y = 0;
export const KING_BOX_W = 38;
export const KING_BOX_H = 38;
export const KING_BOX_Y = 18;
export const CASCADE_TOP_Y = 106;
export const CASCADE_DEFAULT_DY = 18;
export const CASCADE_MIN_DY = 10;

export interface CascadeCardLayout {
  readonly index: number;
  readonly card: Card;
  readonly rect: Rect;
}

export interface CascadeColumnLayout {
  readonly col: CascadeIndex;
  readonly baseRect: Rect;
  readonly dy: number;
  readonly cards: readonly CascadeCardLayout[];
  readonly dropRect: Rect;
}

export interface FreecellTableLayout {
  readonly tableW: number;
  readonly tableH: number;
  readonly freeCells: readonly [Rect, Rect, Rect, Rect];
  readonly homeCells: readonly [Rect, Rect, Rect, Rect];
  readonly kingBox: Rect;
  readonly colXs: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  readonly cascades: readonly [
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
  ];
}

export type FreecellHitTarget =
  | {
      readonly zone: 'freecell';
      readonly index: FreeCellIndex;
      readonly rect: Rect;
      readonly card: Card | null;
    }
  | {
      readonly zone: 'homecell';
      readonly index: HomeCellIndex;
      readonly rect: Rect;
      readonly card: Card | null;
    }
  | {
      readonly zone: 'cascade';
      readonly index: CascadeIndex;
      readonly cardIndex: number; // -1 if empty column
      readonly isBottom: boolean;
      readonly rect: Rect;
      readonly card: Card | null;
    };

export interface FreecellDropMatch {
  readonly target: PileLocation;
  readonly targetRect: Rect;
  readonly area: number;
}

export function computeCascadeColX(tableW: number, col: number): number {
  const w = Math.max(FREECELL_DEFAULT_W, Math.floor(tableW));
  return Math.floor(((col + 1) * (w - 8 * CARD_W)) / 9) + col * CARD_W;
}

export function computeTopRowRects(tableW: number): {
  freeCells: readonly [Rect, Rect, Rect, Rect];
  homeCells: readonly [Rect, Rect, Rect, Rect];
  kingBox: Rect;
} {
  const w = Math.max(FREECELL_DEFAULT_W, Math.floor(tableW));
  const freeCells = [0, 1, 2, 3].map((i) => ({
    x: i * CARD_W,
    y: TOP_ROW_Y,
    w: CARD_W,
    h: CARD_H,
  })) as unknown as readonly [Rect, Rect, Rect, Rect];

  const homeCells = [0, 1, 2, 3].map((i) => ({
    x: w - (4 - i) * CARD_W,
    y: TOP_ROW_Y,
    w: CARD_W,
    h: CARD_H,
  })) as unknown as readonly [Rect, Rect, Rect, Rect];

  const kingBox: Rect = {
    x: Math.floor((w - KING_BOX_W) / 2),
    y: KING_BOX_Y,
    w: KING_BOX_W,
    h: KING_BOX_H,
  };

  return { freeCells, homeCells, kingBox };
}

export function computeCascadeDy(cardCount: number, tableH: number): number {
  if (cardCount <= 1) {
    return CASCADE_DEFAULT_DY;
  }
  const maxBottomY = Math.max(
    CASCADE_TOP_Y + CARD_H,
    Math.floor(tableH) - 4,
  );
  const defaultBottom =
    CASCADE_TOP_Y + (cardCount - 1) * CASCADE_DEFAULT_DY + CARD_H;
  if (defaultBottom <= maxBottomY) {
    return CASCADE_DEFAULT_DY;
  }
  const available = maxBottomY - CASCADE_TOP_Y - CARD_H;
  return Math.max(
    CASCADE_MIN_DY,
    Math.floor(available / (cardCount - 1)),
  );
}

export function computeTableLayout(
  tableW: number,
  tableH: number,
  state: GameState,
): FreecellTableLayout {
  const w = Math.max(FREECELL_DEFAULT_W, Math.floor(tableW));
  const h = Math.max(FREECELL_DEFAULT_H, Math.floor(tableH));
  const top = computeTopRowRects(w);

  const colXs = [0, 1, 2, 3, 4, 5, 6, 7].map((c) =>
    computeCascadeColX(w, c),
  ) as unknown as readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  const cascades = ([0, 1, 2, 3, 4, 5, 6, 7] as const).map((col) => {
    const cx = colXs[col];
    const pile = state.cascades[col];
    const baseRect: Rect = {
      x: cx,
      y: CASCADE_TOP_Y,
      w: CARD_W,
      h: CARD_H,
    };

    if (pile.length === 0) {
      return {
        col,
        baseRect,
        dy: CASCADE_DEFAULT_DY,
        cards: [],
        dropRect: baseRect,
      };
    }

    const dy = computeCascadeDy(pile.length, h);
    const cards: CascadeCardLayout[] = pile.map((card, i) => ({
      index: i,
      card,
      rect: {
        x: cx,
        y: CASCADE_TOP_Y + i * dy,
        w: CARD_W,
        h: CARD_H,
      },
    }));

    return {
      col,
      baseRect,
      dy,
      cards,
      dropRect: cards[cards.length - 1]!.rect,
    };
  }) as unknown as readonly [
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
    CascadeColumnLayout,
  ];

  return {
    tableW: w,
    tableH: h,
    freeCells: top.freeCells,
    homeCells: top.homeCells,
    kingBox: top.kingBox,
    colXs,
    cascades,
  };
}

export function hitTestTable(
  layout: FreecellTableLayout,
  state: GameState,
  x: number,
  y: number,
): FreecellHitTarget | null {
  // 1. Cascades (check front-most bottom card upward, plus empty base slot)
  for (let col = 0; col < 8; col++) {
    const colLayout = layout.cascades[col as CascadeIndex];
    if (colLayout.cards.length === 0) {
      if (pointInRect(x, y, colLayout.baseRect)) {
        return {
          zone: 'cascade',
          index: col as CascadeIndex,
          cardIndex: -1,
          isBottom: false,
          rect: colLayout.baseRect,
          card: null,
        };
      }
      continue;
    }

    for (let i = colLayout.cards.length - 1; i >= 0; i--) {
      const cl = colLayout.cards[i]!;
      if (pointInRect(x, y, cl.rect)) {
        return {
          zone: 'cascade',
          index: col as CascadeIndex,
          cardIndex: cl.index,
          isBottom: i === colLayout.cards.length - 1,
          rect: cl.rect,
          card: cl.card,
        };
      }
    }
  }

  // 2. FreeCells
  for (let f = 0; f < 4; f++) {
    const rect = layout.freeCells[f as FreeCellIndex];
    if (pointInRect(x, y, rect)) {
      return {
        zone: 'freecell',
        index: f as FreeCellIndex,
        rect,
        card: state.freeCells[f as FreeCellIndex],
      };
    }
  }

  // 3. HomeCells
  for (let h = 0; h < 4; h++) {
    const rect = layout.homeCells[h as HomeCellIndex];
    if (pointInRect(x, y, rect)) {
      const pile = state.homeCells[h as HomeCellIndex];
      return {
        zone: 'homecell',
        index: h as HomeCellIndex,
        rect,
        card: pile.length > 0 ? pile[pile.length - 1]! : null,
      };
    }
  }

  return null;
}

export function findBestDropTarget(
  layout: FreecellTableLayout,
  dragRect: Rect,
  from: PileLocation,
  movingCount: number,
  canDrop: (from: PileLocation, to: PileLocation) => boolean,
): FreecellDropMatch | null {
  let best: FreecellDropMatch | null = null;

  if (movingCount === 1) {
    for (let f = 0; f < 4; f++) {
      const target: PileLocation = {
        zone: 'freecell',
        index: f as FreeCellIndex,
      };
      if (!canDrop(from, target)) {
        continue;
      }
      const rect = layout.freeCells[f as FreeCellIndex];
      const area = overlapArea(dragRect, rect);
      if (area > 0 && (!best || area > best.area)) {
        best = { target, targetRect: rect, area };
      }
    }

    for (let h = 0; h < 4; h++) {
      const target: PileLocation = {
        zone: 'homecell',
        index: h as HomeCellIndex,
      };
      if (!canDrop(from, target)) {
        continue;
      }
      const rect = layout.homeCells[h as HomeCellIndex];
      const area = overlapArea(dragRect, rect);
      if (area > 0 && (!best || area > best.area)) {
        best = { target, targetRect: rect, area };
      }
    }
  }

  for (let c = 0; c < 8; c++) {
    const target: PileLocation = {
      zone: 'cascade',
      index: c as CascadeIndex,
    };
    if (!canDrop(from, target)) {
      continue;
    }
    const rect = layout.cascades[c as CascadeIndex].dropRect;
    const area = overlapArea(dragRect, rect);
    if (area > 0 && (!best || area > best.area)) {
      best = { target, targetRect: rect, area };
    }
  }

  return best;
}
