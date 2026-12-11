import {
  FreecellEngine,
  canStackOnCascade,
  getMovableRunStart,
  type Card,
  type CascadeIndex,
  type FreeCellIndex,
  type FreecellOptions,
  type GameState,
  type HomeCellIndex,
  type HudSnapshot,
  type MoveResult,
  type PileLocation,
} from '../../core/freecell';
import {
  CARD_H,
  CARD_W,
  clearCardCorners,
  createDefaultCardAtlas,
  createOffscreenCardCanvas,
  type CardAtlas,
} from '../solitaire';
import { createKingSprites, type KingExpression } from './kingSprite';
import {
  CASCADE_DEFAULT_DY,
  FREECELL_DEFAULT_H,
  FREECELL_DEFAULT_W,
  computeTableLayout,
  findBestDropTarget,
  hitTestTable,
  overlapArea,
  type FreecellHitTarget,
  type FreecellTableLayout,
  type Rect,
} from './layout';

export interface FreecellRendererCallbacks {
  onHudChange?: (hud: HudSnapshot) => void;
  onWin?: (hud: HudSnapshot) => void;
  onNoMoves?: (hud: HudSnapshot) => void;
  onMoveRejected?: (rejection: Extract<MoveResult, { ok: false }>) => void;
  onAskMoveColumn?: (req: {
    fromCol: CascadeIndex;
    toCol: CascadeIndex;
    maxStackCount: number;
  }) => void;
}

interface DragState {
  readonly from: PileLocation;
  readonly cardIndex: number;
  readonly cards: readonly Card[];
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly grabOffsetX: number;
  readonly grabOffsetY: number;
  readonly isTouch: boolean;
  active: boolean;
  x: number;
  y: number;
}

interface PointerDownRecord {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly hit: FreecellHitTarget;
  readonly wasDraggable: boolean;
}

interface TapRecord {
  readonly time: number;
  readonly x: number;
  readonly y: number;
  readonly from: PileLocation;
}

interface FlightItem {
  readonly cards: readonly Card[];
  readonly fromRect: Rect;
  readonly toRect: Rect;
  readonly target: PileLocation;
  readonly dy: number;
  readonly durationMs: number;
  startTime: number;
}

interface PeekState {
  readonly card: Card;
  readonly rect: Rect;
}

const DRAG_THRESHOLD_PX = 4;
const TOUCH_LIFT_OFFSET_PX = -28;
const DOUBLE_TAP_MS = 360;
const DOUBLE_TAP_DIST_PX = 20;
const PLAYER_FLIGHT_MS = 110;
const AUTOMOVE_FLIGHT_MS = 75;

function sameLocation(a: PileLocation, b: PileLocation): boolean {
  return a.zone === b.zone && a.index === b.index;
}

export class FreecellRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: FreecellEngine;
  private readonly callbacks: FreecellRendererCallbacks;
  private readonly kingSprites: Record<KingExpression, HTMLCanvasElement>;
  private readonly invertScratch: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  };

  private atlas: CardAtlas;
  private tableW = FREECELL_DEFAULT_W;
  private tableH = FREECELL_DEFAULT_H;
  private selected: PileLocation | null = null;
  private lastPointerGaze: 'left' | 'right' = 'left';
  private drag: DragState | null = null;
  private pointerDownRec: PointerDownRecord | null = null;
  private lastTap: TapRecord | null = null;
  private peek: PeekState | null = null;
  private flights: FlightItem[] = [];
  private flightRafId: number | null = null;
  private rafScheduled = false;
  private destroyed = false;
  private endStateNotified: 'win' | 'nomoves' | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    engine: FreecellEngine,
    callbacks: FreecellRendererCallbacks = {},
    initialAtlas?: CardAtlas,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.engine = engine;
    this.callbacks = callbacks;
    this.atlas = initialAtlas ?? createDefaultCardAtlas();
    this.kingSprites = createKingSprites();
    this.invertScratch = createOffscreenCardCanvas();

    this.attachEvents();
    this.syncCanvasDimensions();
    this.renderNow();
    this.emitHud();
  }

  resize(tableW: number, tableH: number): void {
    const w = Math.max(FREECELL_DEFAULT_W, Math.floor(tableW));
    const h = Math.max(FREECELL_DEFAULT_H, Math.floor(tableH));
    if (w === this.tableW && h === this.tableH) {
      return;
    }
    this.tableW = w;
    this.tableH = h;
    this.syncCanvasDimensions();
    this.renderNow();
  }

  setAtlas(atlas: CardAtlas): void {
    this.atlas = atlas;
    this.renderNow();
  }

  getAtlas(): CardAtlas {
    return this.atlas;
  }

  newGame(gameNumber: number): void {
    this.clearTransients();
    this.endStateNotified = null;
    this.engine.newGame(gameNumber);
    this.renderNow();
    this.emitHud();
  }

  restartGame(): void {
    this.clearTransients();
    this.endStateNotified = null;
    this.engine.restartGame();
    this.renderNow();
    this.emitHud();
  }

  applyOptions(options: Partial<FreecellOptions>): void {
    this.engine.setOptions(options);
    if (this.engine.getState().options.quickPlay) {
      this.finishAllFlightsImmediately();
    }
    this.renderNow();
    this.emitHud();
  }

  undo(): boolean {
    this.finishAllFlightsImmediately();
    this.selected = null;
    this.drag = null;
    this.peek = null;
    this.endStateNotified = null;
    const ok = this.engine.undo();
    if (ok) {
      this.renderNow();
      this.emitHud();
    }
    return ok;
  }

  clearSelection(): void {
    if (this.selected) {
      this.selected = null;
      this.renderNow();
    }
  }

  commitMoveColumn(
    fromCol: CascadeIndex,
    toCol: CascadeIndex,
    count: number,
  ): void {
    const prevState = this.engine.getState();
    const prevLayout = computeTableLayout(this.tableW, this.tableH, prevState);
    const from: PileLocation = { zone: 'cascade', index: fromCol };
    const to: PileLocation = { zone: 'cascade', index: toCol };

    this.selected = null;
    const res = this.engine.move(from, to, count);
    if (!res.ok) {
      this.renderNow();
      this.callbacks.onMoveRejected?.(res);
      return;
    }

    this.handleSuccessfulMove(res, prevLayout, true);
  }

  getState(): GameState {
    return this.engine.getState();
  }

  getHudSnapshot(): HudSnapshot {
    return this.engine.getHudSnapshot();
  }

  destroy(): void {
    this.destroyed = true;
    this.clearTransients();
    this.detachEvents();
  }

  private clearTransients(): void {
    this.selected = null;
    this.drag = null;
    this.pointerDownRec = null;
    this.lastTap = null;
    this.peek = null;
    this.flights = [];
    if (this.flightRafId !== null) {
      cancelAnimationFrame(this.flightRafId);
      this.flightRafId = null;
    }
  }

  private syncCanvasDimensions(): void {
    this.canvas.width = this.tableW;
    this.canvas.height = this.tableH;
    this.ctx.imageSmoothingEnabled = false;
  }

  private emitHud(): void {
    this.callbacks.onHudChange?.(this.engine.getHudSnapshot());
  }

  private scheduleRender(): void {
    if (this.rafScheduled || this.destroyed || this.flightRafId !== null) {
      return;
    }
    this.rafScheduled = true;
    requestAnimationFrame(() => {
      this.rafScheduled = false;
      if (!this.destroyed && this.flightRafId === null) {
        this.renderNow();
      }
    });
  }

  private getKingExpression(state: GameState): KingExpression {
    if (state.won) {
      return 'win';
    }
    if (state.noMoves) {
      return 'warn';
    }
    if (this.selected) {
      const layout = computeTableLayout(this.tableW, this.tableH, state);
      const cx =
        this.selected.zone === 'freecell'
          ? layout.freeCells[this.selected.index].x + CARD_W / 2
          : this.selected.zone === 'cascade'
            ? layout.cascades[this.selected.index].baseRect.x + CARD_W / 2
            : layout.homeCells[this.selected.index].x + CARD_W / 2;
      return cx < this.tableW / 2 ? 'left' : 'right';
    }
    return this.lastPointerGaze;
  }

  private drawSunkenSlot(rect: Rect): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#000000';
    ctx.fillRect(rect.x, rect.y, rect.w - 1, 1);
    ctx.fillRect(rect.x, rect.y, 1, rect.h - 1);
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(rect.x + 1, rect.y + rect.h - 1, rect.w - 1, 1);
    ctx.fillRect(rect.x + rect.w - 1, rect.y + 1, 1, rect.h - 1);
  }

  private drawKingBox(rect: Rect, expr: KingExpression): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(rect.x, rect.y, rect.w - 1, 1);
    ctx.fillRect(rect.x, rect.y, 1, rect.h - 1);
    ctx.fillStyle = '#000000';
    ctx.fillRect(rect.x + 1, rect.y + rect.h - 1, rect.w - 1, 1);
    ctx.fillRect(rect.x + rect.w - 1, rect.y + 1, 1, rect.h - 1);
    ctx.drawImage(this.kingSprites[expr], rect.x + 3, rect.y + 3);
  }

  private getFaceSprite(cardId: number): HTMLCanvasElement {
    return this.atlas.faces.get(cardId)!;
  }

  private drawInvertedCard(card: Card, x: number, y: number): void {
    const sprite = this.getFaceSprite(card.id);
    const sctx = this.invertScratch.ctx;
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, CARD_W, CARD_H);
    sctx.drawImage(sprite, 0, 0);
    sctx.globalCompositeOperation = 'difference';
    sctx.fillStyle = '#FFFFFF';
    sctx.fillRect(0, 0, CARD_W, CARD_H);
    sctx.globalCompositeOperation = 'source-over';
    clearCardCorners(sctx);
    this.ctx.drawImage(this.invertScratch.canvas, x, y);
  }

  private collectHiddenFlightCardIds(): Set<number> {
    const hidden = new Set<number>();
    for (const f of this.flights) {
      for (const c of f.cards) {
        hidden.add(c.id);
      }
    }
    return hidden;
  }

  renderNow(): void {
    const state = this.engine.getState();
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // 1. Felt background (#007F00)
    ctx.fillStyle = '#007F00';
    ctx.fillRect(0, 0, this.tableW, this.tableH);

    const activeDrag = this.drag && this.drag.active ? this.drag : null;
    const hiddenFlightIds = this.collectHiddenFlightCardIds();

    // 2. FreeCells (top left)
    for (let f = 0; f < 4; f++) {
      const idx = f as FreeCellIndex;
      const rect = layout.freeCells[idx];
      const card = state.freeCells[idx];
      const isDragged =
        activeDrag &&
        activeDrag.from.zone === 'freecell' &&
        activeDrag.from.index === idx;

      if (!card || isDragged || hiddenFlightIds.has(card.id)) {
        this.drawSunkenSlot(rect);
      } else if (
        this.selected?.zone === 'freecell' &&
        this.selected.index === idx
      ) {
        this.drawInvertedCard(card, rect.x, rect.y);
      } else {
        ctx.drawImage(this.getFaceSprite(card.id), rect.x, rect.y);
      }
    }

    // 3. Center King box
    this.drawKingBox(layout.kingBox, this.getKingExpression(state));

    // 4. HomeCells (top right)
    for (let h = 0; h < 4; h++) {
      const idx = h as HomeCellIndex;
      const rect = layout.homeCells[idx];
      const pile = state.homeCells[idx];

      // Find top card in pile not currently in flight
      let topVisible: Card | null = null;
      for (let i = pile.length - 1; i >= 0; i--) {
        const candidate = pile[i]!;
        if (!hiddenFlightIds.has(candidate.id)) {
          topVisible = candidate;
          break;
        }
      }

      if (!topVisible) {
        this.drawSunkenSlot(rect);
      } else {
        ctx.drawImage(this.getFaceSprite(topVisible.id), rect.x, rect.y);
      }
    }

    // 5. 8 Cascades
    for (let c = 0; c < 8; c++) {
      const idx = c as CascadeIndex;
      const colLayout = layout.cascades[idx];
      const dragStartIdx =
        activeDrag &&
        activeDrag.from.zone === 'cascade' &&
        activeDrag.from.index === idx
          ? activeDrag.cardIndex
          : Number.POSITIVE_INFINITY;

      const visibleCards = colLayout.cards.filter(
        (cl) => cl.index < dragStartIdx && !hiddenFlightIds.has(cl.card.id),
      );

      for (let i = 0; i < visibleCards.length; i++) {
        const cl = visibleCards[i]!;
        const isLastOriginal = cl.index === colLayout.cards.length - 1;
        if (
          isLastOriginal &&
          this.selected?.zone === 'cascade' &&
          this.selected.index === idx
        ) {
          this.drawInvertedCard(cl.card, cl.rect.x, cl.rect.y);
        } else {
          ctx.drawImage(this.getFaceSprite(cl.card.id), cl.rect.x, cl.rect.y);
        }
      }
    }

    // 6. Right-click buried card peek
    if (this.peek) {
      ctx.drawImage(
        this.getFaceSprite(this.peek.card.id),
        this.peek.rect.x,
        this.peek.rect.y,
      );
    }

    // 7. In-flight card animation (current active flight only, others wait in source or remain hidden)
    if (this.flights.length > 0) {
      const active = this.flights[0]!;
      const now = performance.now();
      const rawT =
        active.durationMs > 0
          ? Math.min(1, Math.max(0, (now - active.startTime) / active.durationMs))
          : 1;
      const eased = 1 - (1 - rawT) * (1 - rawT);
      const curX = Math.round(
        active.fromRect.x + (active.toRect.x - active.fromRect.x) * eased,
      );
      const curY = Math.round(
        active.fromRect.y + (active.toRect.y - active.fromRect.y) * eased,
      );
      for (let i = 0; i < active.cards.length; i++) {
        ctx.drawImage(
          this.getFaceSprite(active.cards[i]!.id),
          curX,
          curY + i * active.dy,
        );
      }
    }

    // 8. Active dragged stack
    if (activeDrag) {
      for (let i = 0; i < activeDrag.cards.length; i++) {
        ctx.drawImage(
          this.getFaceSprite(activeDrag.cards[i]!.id),
          activeDrag.x,
          activeDrag.y + i * CASCADE_DEFAULT_DY,
        );
      }
    }
  }

  private getSlotOriginRect(
    layout: FreecellTableLayout,
    loc: PileLocation,
    cardCount = 1,
    explicitIndex?: number,
  ): Rect {
    if (loc.zone === 'freecell') {
      return layout.freeCells[loc.index];
    }
    if (loc.zone === 'homecell') {
      return layout.homeCells[loc.index];
    }
    const colLayout = layout.cascades[loc.index];
    if (colLayout.cards.length === 0) {
      return colLayout.baseRect;
    }
    const idx =
      explicitIndex !== undefined
        ? Math.max(0, Math.min(colLayout.cards.length - 1, explicitIndex))
        : Math.max(0, colLayout.cards.length - cardCount);
    return colLayout.cards[idx]!.rect;
  }

  private handleSuccessfulMove(
    res: Extract<MoveResult, { ok: true }>,
    prevLayout: FreecellTableLayout,
    animatePlayerMove: boolean,
  ): void {
    const newState = this.engine.getState();
    const newLayout = computeTableLayout(this.tableW, this.tableH, newState);

    if (!newState.options.quickPlay) {
      const now = performance.now();
      if (animatePlayerMove) {
        const fromRect = this.getSlotOriginRect(
          prevLayout,
          res.from,
          res.cards.length,
        );
        const toRect = this.getSlotOriginRect(
          newLayout,
          res.to,
          res.cards.length,
        );
        this.flights.push({
          cards: res.cards,
          fromRect,
          toRect,
          target: res.to,
          dy: CASCADE_DEFAULT_DY,
          durationMs: PLAYER_FLIGHT_MS,
          startTime: now,
        });
      }

      for (const step of res.autoMoves) {
        const fromRect =
          step.from.zone === 'freecell'
            ? prevLayout.freeCells[step.from.index]
            : prevLayout.cascades[step.from.index].cards.find(
                (c) => c.card.id === step.card.id,
              )?.rect ?? prevLayout.cascades[step.from.index].dropRect;
        const toRect = newLayout.homeCells[step.to.index];
        this.flights.push({
          cards: [step.card],
          fromRect,
          toRect,
          target: step.to,
          dy: 0,
          durationMs: AUTOMOVE_FLIGHT_MS,
          startTime: now,
        });
      }
    }

    this.emitHud();
    if (this.flights.length > 0) {
      this.flights[0]!.startTime = performance.now();
      this.startFlightLoop();
    } else {
      this.renderNow();
      this.notifyEndStateIfNeeded();
    }
  }

  private startFlightLoop(): void {
    if (this.flightRafId !== null || this.destroyed) {
      return;
    }
    const step = () => {
      if (this.destroyed) {
        this.flightRafId = null;
        return;
      }
      const now = performance.now();
      while (this.flights.length > 0) {
        const cur = this.flights[0]!;
        if (now - cur.startTime >= cur.durationMs) {
          this.flights.shift();
          if (this.flights.length > 0) {
            this.flights[0]!.startTime = now;
          }
        } else {
          break;
        }
      }
      this.renderNow();
      if (this.flights.length > 0) {
        this.flightRafId = requestAnimationFrame(step);
      } else {
        this.flightRafId = null;
        this.notifyEndStateIfNeeded();
      }
    };
    this.flightRafId = requestAnimationFrame(step);
  }

  private finishAllFlightsImmediately(): void {
    if (this.flights.length > 0 || this.flightRafId !== null) {
      this.flights = [];
      if (this.flightRafId !== null) {
        cancelAnimationFrame(this.flightRafId);
        this.flightRafId = null;
      }
      this.renderNow();
      this.notifyEndStateIfNeeded();
    }
  }

  private notifyEndStateIfNeeded(): void {
    const state = this.engine.getState();
    if (state.won && this.endStateNotified !== 'win') {
      this.endStateNotified = 'win';
      this.callbacks.onWin?.(this.engine.getHudSnapshot());
    } else if (state.noMoves && this.endStateNotified !== 'nomoves') {
      this.endStateNotified = 'nomoves';
      this.callbacks.onNoMoves?.(this.engine.getHudSnapshot());
    }
  }

  private toLogicalCoords(e: PointerEvent | MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.tableW / rect.width : 1;
    const scaleY = rect.height > 0 ? this.tableH / rect.height : 1;
    return {
      x: Math.floor((e.clientX - rect.left) * scaleX),
      y: Math.floor((e.clientY - rect.top) * scaleY),
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.finishAllFlightsImmediately();
    const state = this.engine.getState();
    if (state.won) {
      return;
    }

    const { x, y } = this.toLogicalCoords(e);
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const hit = hitTestTable(layout, state, x, y);

    if (e.button === 2) {
      if (
        hit &&
        hit.zone === 'cascade' &&
        hit.cardIndex >= 0 &&
        !hit.isBottom &&
        hit.card
      ) {
        this.peek = { card: hit.card, rect: hit.rect };
        this.renderNow();
      }
      return;
    }

    if (e.button !== 0) {
      return;
    }

    if (!hit) {
      this.pointerDownRec = null;
      this.lastTap = null;
      if (this.selected) {
        this.selected = null;
        this.renderNow();
      }
      return;
    }

    let wasDraggable = false;
    if (hit.zone === 'freecell' && hit.card) {
      wasDraggable = true;
      this.drag = {
        from: { zone: 'freecell', index: hit.index },
        cardIndex: 0,
        cards: [hit.card],
        pointerId: e.pointerId,
        startX: x,
        startY: y,
        grabOffsetX: x - hit.rect.x,
        grabOffsetY: y - hit.rect.y,
        isTouch: e.pointerType === 'touch',
        active: false,
        x: hit.rect.x,
        y: hit.rect.y,
      };
    } else if (hit.zone === 'cascade' && hit.cardIndex >= 0) {
      const col = state.cascades[hit.index];
      const runStart = getMovableRunStart(col);
      if (hit.cardIndex >= runStart) {
        wasDraggable = true;
        this.drag = {
          from: { zone: 'cascade', index: hit.index },
          cardIndex: hit.cardIndex,
          cards: col.slice(hit.cardIndex),
          pointerId: e.pointerId,
          startX: x,
          startY: y,
          grabOffsetX: x - hit.rect.x,
          grabOffsetY: y - hit.rect.y,
          isTouch: e.pointerType === 'touch',
          active: false,
          x: hit.rect.x,
          y: hit.rect.y,
        };
      }
    }

    this.pointerDownRec = {
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      hit,
      wasDraggable,
    };

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const { x, y } = this.toLogicalCoords(e);
    const nextGaze: 'left' | 'right' = x < this.tableW / 2 ? 'left' : 'right';
    if (nextGaze !== this.lastPointerGaze) {
      this.lastPointerGaze = nextGaze;
      if (!this.drag?.active && !this.selected) {
        this.scheduleRender();
      }
    }

    const d = this.drag;
    if (!d || d.pointerId !== e.pointerId) {
      return;
    }

    if (!d.active) {
      const dx = x - d.startX;
      const dy = y - d.startY;
      if (dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) {
        return;
      }
      d.active = true;
      this.selected = null;
    }

    const liftY = d.isTouch ? TOUCH_LIFT_OFFSET_PX : 0;
    d.x = Math.round(x - d.grabOffsetX);
    d.y = Math.round(y - d.grabOffsetY + liftY);
    this.scheduleRender();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 2 && this.peek) {
      this.peek = null;
      this.renderNow();
      return;
    }

    if (e.button !== 0) {
      return;
    }

    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore cleanup errors on synthetic pointer events
    }

    const d =
      this.drag && this.drag.pointerId === e.pointerId ? this.drag : null;
    const downRec =
      this.pointerDownRec && this.pointerDownRec.pointerId === e.pointerId
        ? this.pointerDownRec
        : null;
    this.drag = null;
    this.pointerDownRec = null;

    if (d && d.active) {
      this.lastTap = null;
      const prevState = this.engine.getState();
      const prevLayout = computeTableLayout(this.tableW, this.tableH, prevState);
      const dragRect: Rect = {
        x: d.x,
        y: d.y,
        w: CARD_W,
        h: CARD_H + (d.cards.length - 1) * CASCADE_DEFAULT_DY,
      };
      const match = findBestDropTarget(
        prevLayout,
        dragRect,
        d.from,
        d.cards.length,
        (from, to) => this.engine.canMove(from, to, d.cards.length).ok,
      );

      if (match) {
        const res = this.engine.move(d.from, match.target, d.cards.length);
        if (res.ok) {
          this.handleSuccessfulMove(res, prevLayout, false);
          return;
        }
      } else {
        // Check if drag failed specifically due to supermove capacity on a matching cascade
        let bestRejected: Extract<MoveResult, { ok: false }> | null = null;
        let bestRejectedArea = 0;
        for (let c = 0; c < 8; c++) {
          const target: PileLocation = {
            zone: 'cascade',
            index: c as CascadeIndex,
          };
          const col = prevState.cascades[c as CascadeIndex];
          const stackMatches =
            col.length === 0 ||
            canStackOnCascade(d.cards[0]!, col[col.length - 1]!);
          if (!stackMatches) {
            continue;
          }
          const area = overlapArea(
            dragRect,
            prevLayout.cascades[c as CascadeIndex].dropRect,
          );
          if (area > bestRejectedArea) {
            const check = this.engine.canMove(d.from, target, d.cards.length);
            if (!check.ok && check.reason === 'supermove_limit') {
              bestRejected = check;
              bestRejectedArea = area;
            }
          }
        }
        if (bestRejected) {
          this.renderNow();
          this.callbacks.onMoveRejected?.(bestRejected);
          return;
        }
      }

      this.renderNow();
      return;
    }

    if (!downRec) {
      return;
    }

    const { x, y } = this.toLogicalCoords(e);
    const hit = downRec.hit;
    const hitLoc: PileLocation = { zone: hit.zone, index: hit.index } as PileLocation;

    // Double-click / double-tap detection
    const now = performance.now();
    const prev = this.lastTap;
    const isDouble =
      prev !== null &&
      now - prev.time <= DOUBLE_TAP_MS &&
      Math.hypot(x - prev.x, y - prev.y) <= DOUBLE_TAP_DIST_PX &&
      sameLocation(prev.from, hitLoc);

    if (
      isDouble &&
      (hitLoc.zone === 'freecell' || hitLoc.zone === 'cascade') &&
      hit.card !== null
    ) {
      this.lastTap = null;
      this.selected = null;
      const prevState = this.engine.getState();
      const prevLayout = computeTableLayout(this.tableW, this.tableH, prevState);
      const res = this.engine.doubleClick(hitLoc);
      if (res.ok) {
        this.handleSuccessfulMove(res, prevLayout, true);
      } else {
        this.renderNow();
        if (res.reason === 'no_empty_freecell') {
          this.callbacks.onMoveRejected?.(res);
        }
      }
      return;
    }

    // Single click with active selection
    if (this.selected) {
      if (sameLocation(this.selected, hitLoc)) {
        this.selected = null;
        this.lastTap = { time: now, x, y, from: hitLoc };
        this.renderNow();
        return;
      }

      const prevState = this.engine.getState();
      const prevLayout = computeTableLayout(this.tableW, this.tableH, prevState);
      const source = this.selected;
      const resolution = this.engine.resolveClickMove(source, hitLoc);
      if (resolution.ok) {
        this.selected = null;
        this.lastTap = null;
        this.handleSuccessfulMove(resolution, prevLayout, true);
        return;
      }

      if (resolution.reason === 'ambiguous_empty_column') {
        this.selected = null;
        this.lastTap = null;
        this.renderNow();
        this.callbacks.onAskMoveColumn?.({
          fromCol: resolution.fromCol,
          toCol: resolution.toCol,
          maxStackCount: resolution.maxStackCount,
        });
        return;
      }

      this.selected = null;
      this.lastTap = null;
      this.renderNow();
      this.callbacks.onMoveRejected?.(resolution);
      return;
    }

    // Single click with no active selection: select exposed card in FreeCell or Cascade
    if (
      (hitLoc.zone === 'freecell' && hit.card !== null) ||
      (hitLoc.zone === 'cascade' && hit.card !== null)
    ) {
      this.selected = hitLoc;
      this.lastTap = { time: now, x, y, from: hitLoc };
      this.renderNow();
    } else {
      this.lastTap = null;
    }
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.peek) {
      this.peek = null;
      this.renderNow();
    }
    if (this.drag && this.drag.pointerId === e.pointerId) {
      this.drag = null;
      this.pointerDownRec = null;
      this.renderNow();
    }
  };

  private handlePointerLeave = (): void => {
    if (this.peek) {
      this.peek = null;
      this.renderNow();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private detachEvents(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
