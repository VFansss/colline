import {
  SolitaireEngine,
  canRecycleStock,
  type Card,
  type GameState,
  type HudSnapshot,
  type PileLocation,
  type SolitaireOptions,
} from '../../core/solitaire';
import {
  CARD_H,
  CARD_W,
  DEFAULT_BACK_ID,
  clearCardCorners,
  createOffscreenCardCanvas,
  type CardAtlas,
} from './atlas';
import { startWinCascade } from './cascade';
import { createDefaultCardAtlas } from './defaultDeck';
import {
  TABLEAU_DY_UP,
  computeTableLayout,
  findBestDropTarget,
  hitTestTable,
  resolveWasteRenderLayout,
  type DropMatch,
  type Rect,
  type TableLayout,
} from './layout';

export interface SolitaireRendererCallbacks {
  onHudChange?: (hud: HudSnapshot) => void;
  onWinReady?: (hud: HudSnapshot) => void;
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
  dropMatch: DropMatch | null;
}

interface TapRecord {
  readonly time: number;
  readonly x: number;
  readonly y: number;
  readonly from: PileLocation;
  readonly cardIndex: number;
}

const DRAG_THRESHOLD_PX = 4;
const TOUCH_LIFT_OFFSET_PX = -28;
const DOUBLE_TAP_MS = 360;
const DOUBLE_TAP_DIST_PX = 20;

export class SolitaireRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: SolitaireEngine;
  private readonly callbacks: SolitaireRendererCallbacks;
  private readonly invertScratch: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  };

  private atlas: CardAtlas;
  private backId: number = DEFAULT_BACK_ID;
  private tableW = 585;
  private tableH = 367;
  private drag: DragState | null = null;
  private lastTap: TapRecord | null = null;
  private cascadeStop: (() => void) | null = null;
  private rafScheduled = false;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    engine: SolitaireEngine,
    callbacks: SolitaireRendererCallbacks = {},
    initialAtlas?: CardAtlas,
    initialBackId: number = DEFAULT_BACK_ID,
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
    this.backId = initialBackId;
    this.invertScratch = createOffscreenCardCanvas();

    this.attachEvents();
    this.syncCanvasDimensions();
    this.renderNow();
    this.emitHud();
  }

  resize(tableW: number, tableH: number): void {
    const w = Math.max(320, Math.floor(tableW));
    const h = Math.max(220, Math.floor(tableH));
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

  setBackId(backId: number): void {
    this.backId = backId;
    this.renderNow();
  }

  getAtlas(): CardAtlas {
    return this.atlas;
  }

  getBackId(): number {
    return this.backId;
  }

  deal(seed?: number): void {
    this.stopCascade();
    this.drag = null;
    this.lastTap = null;
    this.engine.deal(seed);
    this.renderNow();
    this.emitHud();
  }

  undo(): boolean {
    if (this.cascadeStop) {
      return false;
    }
    this.drag = null;
    const ok = this.engine.undo();
    if (ok) {
      this.renderNow();
      this.emitHud();
    }
    return ok;
  }

  applyOptions(options: SolitaireOptions): { redealt: boolean } {
    this.stopCascade();
    this.drag = null;
    const res = this.engine.applyOptions(options);
    this.renderNow();
    this.emitHud();
    return res;
  }

  tickSecond(): void {
    if (this.engine.tickSecond()) {
      this.emitHud();
    }
  }

  interruptCascade(): boolean {
    if (!this.cascadeStop) {
      return false;
    }
    this.stopCascade(true);
    return true;
  }

  getState(): GameState {
    return this.engine.getState();
  }

  getHudSnapshot(): HudSnapshot {
    return this.engine.getHudSnapshot();
  }

  destroy(): void {
    this.destroyed = true;
    this.stopCascade();
    this.detachEvents();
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
    if (this.rafScheduled || this.destroyed || this.cascadeStop) {
      return;
    }
    this.rafScheduled = true;
    requestAnimationFrame(() => {
      this.rafScheduled = false;
      if (!this.destroyed && !this.cascadeStop) {
        this.renderNow();
      }
    });
  }

  private stopCascade(notifyWin = false): void {
    if (this.cascadeStop) {
      const fn = this.cascadeStop;
      this.cascadeStop = null;
      fn();
      this.renderNow();
      if (notifyWin) {
        this.callbacks.onWinReady?.(this.engine.getHudSnapshot());
      }
    }
  }

  private maybeStartCascade(): void {
    const state = this.engine.getState();
    if (!state.won) {
      return;
    }
    this.emitHud();
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const runner = startWinCascade(
      this.canvas,
      this.tableW,
      this.tableH,
      state,
      layout,
      this.atlas,
      () => {
        if (this.cascadeStop) {
          this.cascadeStop = null;
          this.renderNow();
          this.callbacks.onWinReady?.(this.engine.getHudSnapshot());
        }
      },
    );
    this.cascadeStop = () => runner.stop();
  }

  private getBackSprite(): HTMLCanvasElement {
    return (
      this.atlas.backs.get(this.backId) ??
      this.atlas.backs.get(DEFAULT_BACK_ID) ??
      this.atlas.backs.values().next().value!
    );
  }

  private getFaceSprite(cardId: number): HTMLCanvasElement {
    return this.atlas.faces.get(cardId)!;
  }

  private drawInvertedSprite(
    sprite: HTMLCanvasElement,
    x: number,
    y: number,
  ): void {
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

  renderNow(): void {
    const state = this.engine.getState();
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // 1. Felt background (#008000)
    ctx.fillStyle = '#008000';
    ctx.fillRect(0, 0, this.tableW, this.tableH);

    const backSprite = this.getBackSprite();
    const activeDrag =
      this.drag && this.drag.active && !state.options.outlineDragging
        ? this.drag
        : null;
    const outlineHighlight =
      this.drag && this.drag.active && state.options.outlineDragging
        ? this.drag.dropMatch
        : null;

    // 2. Stock
    if (state.stock.length === 0) {
      const canRecycle = canRecycleStock(
        state.options.drawMode,
        state.options.scoringMode,
        state.stockPasses,
      );
      ctx.drawImage(
        canRecycle
          ? this.atlas.emptyStockRecycle
          : this.atlas.emptyStockBlocked,
        layout.stock.baseRect.x,
        layout.stock.baseRect.y,
      );
    } else {
      for (const rect of layout.stock.layerRects) {
        ctx.drawImage(backSprite, rect.x, rect.y);
      }
    }

    // 3. Waste
    const draggingWaste = Boolean(
      activeDrag && activeDrag.from.zone === 'waste',
    );
    const wasteView = resolveWasteRenderLayout(
      layout.waste,
      state.waste,
      draggingWaste,
    );
    if (wasteView.visibleCards.length > 0) {
      for (const rect of wasteView.underStackRects) {
        ctx.drawImage(this.getFaceSprite(state.waste[0]!.id), rect.x, rect.y);
      }
      for (const vc of wasteView.visibleCards) {
        ctx.drawImage(this.getFaceSprite(vc.card.id), vc.rect.x, vc.rect.y);
      }
    }

    // 4. Foundations
    for (let f = 0; f < 4; f++) {
      const fl = layout.foundations[f as 0 | 1 | 2 | 3];
      const pile = state.foundations[f as 0 | 1 | 2 | 3];
      const draggingTop =
        activeDrag &&
        activeDrag.from.zone === 'foundation' &&
        activeDrag.from.index === f;

      const effectiveCount = draggingTop ? pile.length - 1 : pile.length;
      const isHighlighted =
        outlineHighlight?.target.zone === 'foundation' &&
        outlineHighlight.target.index === f;

      if (effectiveCount <= 0) {
        if (isHighlighted) {
          this.drawInvertedSprite(
            this.atlas.emptyFoundation,
            fl.baseRect.x,
            fl.baseRect.y,
          );
        } else {
          ctx.drawImage(
            this.atlas.emptyFoundation,
            fl.baseRect.x,
            fl.baseRect.y,
          );
        }
      } else if (draggingTop) {
        const underCard = pile[pile.length - 2]!;
        const prevRect =
          fl.layerRects[Math.max(0, fl.layerRects.length - 2)] ?? fl.baseRect;
        ctx.drawImage(this.getFaceSprite(underCard.id), prevRect.x, prevRect.y);
      } else {
        const topCard = pile[pile.length - 1]!;
        for (let i = 0; i < fl.layerRects.length; i++) {
          const r = fl.layerRects[i]!;
          const sprite = this.getFaceSprite(topCard.id);
          if (i === fl.layerRects.length - 1 && isHighlighted) {
            this.drawInvertedSprite(sprite, r.x, r.y);
          } else {
            ctx.drawImage(sprite, r.x, r.y);
          }
        }
      }
    }

    // 5. Tableau columns
    for (let col = 0; col < 7; col++) {
      const colLayout = layout.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6];
      const isHighlighted =
        outlineHighlight?.target.zone === 'tableau' &&
        outlineHighlight.target.index === col;

      if (colLayout.cards.length === 0) {
        if (isHighlighted) {
          ctx.save();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.strokeRect(
            colLayout.baseRect.x + 1,
            colLayout.baseRect.y + 1,
            CARD_W - 2,
            CARD_H - 2,
          );
          ctx.restore();
        }
        continue;
      }

      const hideFromIdx =
        activeDrag &&
        activeDrag.from.zone === 'tableau' &&
        activeDrag.from.index === col
          ? activeDrag.cardIndex
          : Number.POSITIVE_INFINITY;

      for (let i = 0; i < colLayout.cards.length; i++) {
        if (i >= hideFromIdx) {
          break;
        }
        const cl = colLayout.cards[i]!;
        const sprite = cl.faceUp ? this.getFaceSprite(cl.card.id) : backSprite;
        if (i === colLayout.cards.length - 1 && isHighlighted) {
          this.drawInvertedSprite(sprite, cl.rect.x, cl.rect.y);
        } else {
          ctx.drawImage(sprite, cl.rect.x, cl.rect.y);
        }
      }
    }

    // 6. Active Drag Layer (normal cards OR classic outline box)
    if (this.drag && this.drag.active) {
      const d = this.drag;
      if (state.options.outlineDragging) {
        const totalH = CARD_H + (d.cards.length - 1) * TABLEAU_DY_UP;
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeRect(d.x + 1, d.y + 1, CARD_W - 2, totalH - 2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(d.x + 1.5, d.y + 1.5, CARD_W - 3, totalH - 3);
        ctx.restore();
      } else {
        for (let i = 0; i < d.cards.length; i++) {
          const card = d.cards[i]!;
          ctx.drawImage(
            this.getFaceSprite(card.id),
            d.x,
            d.y + i * TABLEAU_DY_UP,
          );
        }
      }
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
    if (e.button !== 0) {
      return;
    }
    if (this.cascadeStop) {
      this.stopCascade(true);
      return;
    }

    const state = this.engine.getState();
    if (state.won) {
      return;
    }

    const { x, y } = this.toLogicalCoords(e);
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const hit = hitTestTable(layout, state, x, y);
    if (!hit) {
      this.lastTap = null;
      return;
    }

    if (hit.zone === 'stock') {
      this.lastTap = null;
      if (this.engine.clickStock()) {
        this.renderNow();
        this.emitHud();
      }
      return;
    }

    if (hit.zone === 'tableau' && !hit.faceUp) {
      this.lastTap = null;
      if (hit.isTop && this.engine.flipTableauTop(hit.index)) {
        this.renderNow();
        this.emitHud();
      }
      return;
    }

    let from: PileLocation;
    let cardIndex = 0;
    let cards: Card[] = [];
    if (hit.zone === 'waste') {
      from = { zone: 'waste' };
      cardIndex = state.waste.length - 1;
      cards = [hit.card];
    } else if (hit.zone === 'foundation') {
      if (!hit.card) return;
      from = { zone: 'foundation', index: hit.index };
      cardIndex = state.foundations[hit.index].length - 1;
      cards = [hit.card];
    } else {
      from = { zone: 'tableau', index: hit.index };
      cardIndex = hit.cardIndex;
      cards = state.tableau[hit.index].slice(cardIndex).map((t) => t.card);
    }

    this.drag = {
      from,
      cardIndex,
      cards,
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      grabOffsetX: x - hit.rect.x,
      grabOffsetY: y - hit.rect.y,
      isTouch: e.pointerType === 'touch',
      active: false,
      x: hit.rect.x,
      y: hit.rect.y,
      dropMatch: null,
    };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.pointerId !== e.pointerId) {
      return;
    }
    const { x, y } = this.toLogicalCoords(e);
    if (!d.active) {
      const dx = x - d.startX;
      const dy = y - d.startY;
      if (dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) {
        return;
      }
      d.active = true;
    }

    const liftY = d.isTouch ? TOUCH_LIFT_OFFSET_PX : 0;
    d.x = Math.round(x - d.grabOffsetX);
    d.y = Math.round(y - d.grabOffsetY + liftY);

    const state = this.engine.getState();
    const layout = computeTableLayout(this.tableW, this.tableH, state);
    const dragRect: Rect = {
      x: d.x,
      y: d.y,
      w: CARD_W,
      h: CARD_H + (d.cards.length - 1) * TABLEAU_DY_UP,
    };
    d.dropMatch = findBestDropTarget(
      layout,
      dragRect,
      d.from,
      d.cards.length,
      (from, to) => this.engine.canMoveCards(from, to, d.cardIndex),
    );
    this.scheduleRender();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.pointerId !== e.pointerId) {
      return;
    }
    this.drag = null;
    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic event cleanup errors
    }

    if (d.active) {
      this.lastTap = null;
      if (d.dropMatch) {
        this.engine.moveCards(d.from, d.dropMatch.target, d.cardIndex);
      }
      this.renderNow();
      this.emitHud();
      this.maybeStartCascade();
      return;
    }

    // Tap / click without drag: check double-click / double-tap auto-move to foundation
    const { x, y } = this.toLogicalCoords(e);
    const now = performance.now();
    const prev = this.lastTap;
    const isSameOrigin =
      prev !== null &&
      now - prev.time <= DOUBLE_TAP_MS &&
      Math.hypot(x - prev.x, y - prev.y) <= DOUBLE_TAP_DIST_PX &&
      prev.from.zone === d.from.zone &&
      (prev.from.zone !== 'tableau' ||
        (d.from.zone === 'tableau' && prev.from.index === d.from.index)) &&
      prev.cardIndex === d.cardIndex;

    if (isSameOrigin && d.cards.length === 1 && d.from.zone !== 'foundation') {
      this.lastTap = null;
      if (this.engine.autoMoveToFoundation(d.from)) {
        this.renderNow();
        this.emitHud();
        this.maybeStartCascade();
      }
      return;
    }

    this.lastTap = {
      time: now,
      x,
      y,
      from: d.from,
      cardIndex: d.cardIndex,
    };
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.drag && this.drag.pointerId === e.pointerId) {
      this.drag = null;
      this.renderNow();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    if (this.cascadeStop) {
      this.stopCascade(true);
      return;
    }
    if (this.drag?.active) {
      return;
    }
    const moved = this.engine.sweepToFoundations();
    if (moved > 0) {
      this.renderNow();
      this.emitHud();
      this.maybeStartCascade();
    }
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private detachEvents(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
