import type { Card, Seat } from '../../core/hearts';
import { CARD_H, CARD_W } from '../solitaire';

export const DEFAULT_TABLE_W = 530;
export const DEFAULT_TABLE_H = 404;
export const FELT_COLOR = '#007F00';
export const HAND_STEP = 15;
export const MOBILE_MAX_SOUTH_STEP = 28;
export const SELECTED_LIFT_PX = 20;
export const HOVER_LIFT_PX = 6;
export const ACTION_BTN_W = 105;
export const ACTION_BTN_H = 28;
export const MOBILE_ACTION_BTN_W = 150;
export const MOBILE_ACTION_BTN_H = 40;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface SouthCardLayout extends Rect {
  readonly card: Card;
  readonly index: number;
  readonly lifted: boolean;
  readonly hovered: boolean;
}

export interface OpponentCardLayout extends Rect {
  readonly index: number;
  readonly markedForPass: boolean;
  readonly dotPos: Point | null;
}

export interface PlayerLabelLayout {
  readonly seat: Seat;
  readonly x: number;
  readonly y: number;
  readonly align: 'left' | 'right' | 'center';
}

export interface ActionButtonLayout extends Rect {
  readonly leftPct: number;
  readonly topPct: number;
  readonly widthPct: number;
  readonly heightPct: number;
}

export interface HeartsLayoutInput {
  readonly hands: readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];
  readonly liftedCardIds: ReadonlySet<number>;
  readonly interactiveCardIds: ReadonlySet<number>;
  readonly hoveredCardId: number | null;
  readonly aiPassCounts?: readonly [number, number, number, number];
  readonly showAiPassDots: boolean;
}

export interface HeartsTableLayout {
  readonly tableW: number;
  readonly tableH: number;
  readonly isPortraitMobile: boolean;
  readonly southCards: readonly SouthCardLayout[];
  readonly westCards: readonly OpponentCardLayout[];
  readonly northCards: readonly OpponentCardLayout[];
  readonly eastCards: readonly OpponentCardLayout[];
  readonly trickSlots: readonly [Point, Point, Point, Point];
  readonly sweepTargets: readonly [Point, Point, Point, Point];
  readonly labels: readonly [
    PlayerLabelLayout,
    PlayerLabelLayout,
    PlayerLabelLayout,
    PlayerLabelLayout,
  ];
  readonly actionButton: ActionButtonLayout;
  readonly southBaseY: number;
}

export function pointInRect(px: number, py: number, rect: Rect): boolean {
  return (
    px >= rect.x &&
    px < rect.x + rect.w &&
    py >= rect.y &&
    py < rect.y + rect.h
  );
}

/**
 * Computes pure pixel-perfect coordinates for all 4 hands, pass dots,
 * labels, center trick pinwheel, and Pass/OK button.
 */
export function computeHeartsLayout(
  tableW: number,
  tableH: number,
  input: HeartsLayoutInput,
): HeartsTableLayout {
  const w = Math.max(320, Math.floor(tableW));
  const h = Math.max(300, Math.floor(tableH));
  const isPortraitMobile = h > w * 1.15;

  // South hand (Seat 0)
  const southHand = input.hands[0];
  const southCount = southHand.length;
  let southStep = HAND_STEP;
  if (isPortraitMobile && southCount > 1) {
    const maxSouthW = Math.max(CARD_W + 24, w - 24);
    const desired = Math.floor((maxSouthW - CARD_W) / (southCount - 1));
    southStep = Math.max(HAND_STEP, Math.min(MOBILE_MAX_SOUTH_STEP, desired));
  }
  const southSpan = southCount > 0 ? (southCount - 1) * southStep + CARD_W : CARD_W;
  const southX0 = Math.floor((w - southSpan) / 2);
  const southBaseY = h - CARD_H - (isPortraitMobile ? 12 : 7);

  const southCards: SouthCardLayout[] = [];
  for (let i = 0; i < southCount; i++) {
    const card = southHand[i]!;
    const lifted = input.liftedCardIds.has(card.id);
    const hovered =
      !lifted &&
      input.hoveredCardId === card.id &&
      input.interactiveCardIds.has(card.id);
    const liftOffset = lifted ? SELECTED_LIFT_PX : hovered ? HOVER_LIFT_PX : 0;
    southCards.push({
      card,
      index: i,
      x: southX0 + i * southStep,
      y: southBaseY - liftOffset,
      w: CARD_W,
      h: CARD_H,
      lifted,
      hovered,
    });
  }

  // North hand (Seat 2): horizontal top, drawn right-to-left so leftmost is on top
  const northCount = input.hands[2].length;
  const northSpan = northCount > 0 ? (northCount - 1) * HAND_STEP + CARD_W : CARD_W;
  const northX0 = Math.floor((w - northSpan) / 2);
  const northY = 3;
  const northPassIndices = new Set([2, 6, 10]);
  const northCards: OpponentCardLayout[] = [];
  for (let drawIdx = 0; drawIdx < northCount; drawIdx++) {
    const i = northCount - 1 - drawIdx;
    const cardX = northX0 + i * HAND_STEP;
    const marked =
      input.showAiPassDots &&
      (input.aiPassCounts?.[2] ?? 0) === 3 &&
      northPassIndices.has(i % 13);
    const dotPos: Point | null = marked
      ? { x: cardX + (i === 0 ? 35 : CARD_W - 8), y: northY + CARD_H + 4 }
      : null;
    northCards.push({
      index: i,
      x: cardX,
      y: northY,
      w: CARD_W,
      h: CARD_H,
      markedForPass: marked,
      dotPos,
    });
  }

  // Vertical centering anchor matching observed 530x404 geometry (cy = 200)
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2) - 2;

  // West hand (Seat 1): vertical left, drawn top-to-bottom (bottom on top)
  const westX = 9;
  const westCount = input.hands[1].length;
  const westSpan = westCount > 0 ? (westCount - 1) * HAND_STEP + CARD_H : CARD_H;
  const westY0 = Math.max(48, cy - Math.floor(westSpan / 2));
  const westPassIndices = new Set([1, 4, 10]);
  const westCards: OpponentCardLayout[] = [];
  for (let i = 0; i < westCount; i++) {
    const cardY = westY0 + i * HAND_STEP;
    const marked =
      input.showAiPassDots &&
      (input.aiPassCounts?.[1] ?? 0) === 3 &&
      westPassIndices.has(i % 13);
    const dotPos: Point | null = marked
      ? {
          x: westX + CARD_W + 4,
          y: cardY + (i === westCount - 1 ? 48 : 7),
        }
      : null;
    westCards.push({
      index: i,
      x: westX,
      y: cardY,
      w: CARD_W,
      h: CARD_H,
      markedForPass: marked,
      dotPos,
    });
  }

  // East hand (Seat 3): vertical right, drawn bottom-to-top (top on top)
  const eastX = w - CARD_W - 9;
  const eastCount = input.hands[3].length;
  const eastSpan = eastCount > 0 ? (eastCount - 1) * HAND_STEP + CARD_H : CARD_H;
  const eastY0 = Math.max(48, cy - Math.floor(eastSpan / 2));
  const eastPassIndices = new Set([1, 7, 11]);
  const eastCards: OpponentCardLayout[] = [];
  for (let drawIdx = 0; drawIdx < eastCount; drawIdx++) {
    const i = eastCount - 1 - drawIdx;
    const cardY = eastY0 + i * HAND_STEP;
    const marked =
      input.showAiPassDots &&
      (input.aiPassCounts?.[3] ?? 0) === 3 &&
      eastPassIndices.has(i % 13);
    const dotPos: Point | null = marked
      ? {
          x: eastX - 6,
          y: cardY + (i === 0 ? 48 : CARD_H - 9),
        }
      : null;
    eastCards.push({
      index: i,
      x: eastX,
      y: cardY,
      w: CARD_W,
      h: CARD_H,
      markedForPass: marked,
      dotPos,
    });
  }

  // Trick pinwheel (South, West, North, East)
  const trickSlots: readonly [Point, Point, Point, Point] = [
    { x: cx - 40, y: cy - 18 },
    { x: cx - 65, y: cy - 53 },
    { x: cx - 30, y: cy - 78 },
    { x: cx - 5, y: cy - 43 },
  ];

  // Sweep destinations when trick slides to winner
  const sweepTargets: readonly [Point, Point, Point, Point] = [
    { x: cx - Math.floor(CARD_W / 2), y: southBaseY + 12 },
    { x: westX, y: cy - Math.floor(CARD_H / 2) },
    { x: cx - Math.floor(CARD_W / 2), y: northY - 12 },
    { x: eastX, y: cy - Math.floor(CARD_H / 2) },
  ];

  // Player labels
  const southLabel: PlayerLabelLayout =
    southX0 >= 76
      ? {
          seat: 0,
          x: southX0 - 6,
          y: southBaseY + CARD_H - 6,
          align: 'right',
        }
      : {
          seat: 0,
          x: Math.max(9, southX0),
          y: southBaseY - SELECTED_LIFT_PX - 10,
          align: 'left',
        };

  const westLabel: PlayerLabelLayout = {
    seat: 1,
    x: westX,
    y: Math.max(15, westY0 - 6),
    align: 'left',
  };

  const northRight = northX0 + northSpan;
  const northLabel: PlayerLabelLayout =
    w - northRight >= 68
      ? {
          seat: 2,
          x: northRight + 7,
          y: northY + 12,
          align: 'left',
        }
      : {
          seat: 2,
          x: cx,
          y: northY + CARD_H + 16,
          align: 'center',
        };

  const eastBottom = eastY0 + eastSpan;
  const southRight = southX0 + southSpan;
  const eastLabel: PlayerLabelLayout = {
    seat: 3,
    x: w - 9,
    y:
      southRight > eastX - 8
        ? Math.min(southBaseY - SELECTED_LIFT_PX - 6, eastBottom + 14)
        : eastBottom + 14,
    align: 'right',
  };

  // Action button centered above South hand, clearing lifted cards cleanly
  const btnW = isPortraitMobile ? MOBILE_ACTION_BTN_W : ACTION_BTN_W;
  const btnH = isPortraitMobile ? MOBILE_ACTION_BTN_H : ACTION_BTN_H;
  const btnX = Math.floor((w - btnW) / 2);
  const btnY = isPortraitMobile
    ? southBaseY - SELECTED_LIFT_PX - btnH - 18
    : southBaseY - 64;

  const actionButton: ActionButtonLayout = {
    x: btnX,
    y: btnY,
    w: btnW,
    h: btnH,
    leftPct: (btnX / w) * 100,
    topPct: (btnY / h) * 100,
    widthPct: (btnW / w) * 100,
    heightPct: (btnH / h) * 100,
  };

  return {
    tableW: w,
    tableH: h,
    isPortraitMobile,
    southCards,
    westCards,
    northCards,
    eastCards,
    trickSlots,
    sweepTargets,
    labels: [southLabel, westLabel, northLabel, eastLabel],
    actionButton,
    southBaseY,
  };
}

/**
 * Hit-tests South hand cards in top-to-bottom visual z-order (rightmost first).
 */
export function hitTestSouthCard(
  px: number,
  py: number,
  layout: HeartsTableLayout,
): SouthCardLayout | null {
  for (let i = layout.southCards.length - 1; i >= 0; i--) {
    const item = layout.southCards[i];
    if (item && pointInRect(px, py, item)) {
      return item;
    }
  }
  return null;
}

export function cardHandPosition(
  seat: Seat,
  cardIndex: number,
  handLen: number,
  layout: HeartsTableLayout,
): Point {
  if (seat === 0) {
    const item = layout.southCards[cardIndex];
    if (item) return { x: item.x, y: item.y };
    return { x: Math.floor(layout.tableW / 2 - CARD_W / 2), y: layout.southBaseY };
  }
  if (seat === 1) {
    const mid = layout.westCards[Math.min(cardIndex, Math.max(0, layout.westCards.length - 1))];
    return mid ? { x: mid.x, y: mid.y } : { x: 9, y: Math.floor(layout.tableH / 2 - CARD_H / 2) };
  }
  if (seat === 2) {
    const target = layout.northCards.find((c) => c.index === cardIndex);
    if (target) return { x: target.x, y: target.y };
    return {
      x: Math.floor((layout.tableW - (handLen * HAND_STEP + CARD_W)) / 2),
      y: 3,
    };
  }
  const target = layout.eastCards.find((c) => c.index === cardIndex);
  if (target) return { x: target.x, y: target.y };
  return {
    x: layout.tableW - CARD_W - 9,
    y: Math.floor(layout.tableH / 2 - CARD_H / 2),
  };
}
