import {
  SpiderEngine,
  type SpiderCard,
  type SpiderDifficulty,
  type SpiderGameState,
  type SpiderHint,
  type SpiderHudSnapshot,
  type SpiderOptions,
} from '../../core/spider';
import {
  CARD_H,
  CARD_W,
  DEFAULT_BACK_ID,
  clearCardCorners,
  createDefaultCardAtlas,
  createOffscreenCardCanvas,
  type CardAtlas,
} from '../solitaire';
import { startSpiderCelebration, type CelebrationHandle } from './celebration';
import {
  SPIDER_FELT_BASE_HEX,
  createSpiderFeltPattern,
  drawEmptyColumnOutline,
} from './felt';
import {
  DRAG_DY_UP,
  SPIDER_MIN_LOGICAL_H,
  SPIDER_MIN_LOGICAL_W,
  computeSpiderLayout,
  findBestSpiderDropTarget,
  hitTestSpiderTable,
  type Rect,
  type SpiderDropMatch,
  type SpiderTableLayout,
} from './layout';
import { SpiderSoundEngine } from './sound';

export interface SpiderScoreLabels {
  readonly score: string;
  readonly moves: string;
}

export interface SpiderRendererCallbacks {
  onHudChange?: (hud: SpiderHudSnapshot) => void;
  onDealBlocked?: () => void;
  onNoHint?: () => void;
  onWinReady?: (hud: SpiderHudSnapshot) => void;
}

interface DragState {
  readonly fromCol: number;
  readonly cardIndex: number;
  readonly cards: readonly SpiderCard[];
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly grabOffsetX: number;
  readonly grabOffsetY: number;
  readonly isTouch: boolean;
  active: boolean;
  x: number;
  y: number;
  dropMatch: SpiderDropMatch | null;
}

interface TapRecord {
  readonly time: number;
  readonly x: number;
  readonly y: number;
  readonly col: number;
  readonly cardIndex: number;
}

interface FlightCard {
  readonly cardId: number;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly startTime: number;
  readonly durationMs: number;
  readonly hideColTop?: number;
  readonly hideCompletedIdx?: number;
}

interface ActiveHintState {
  readonly hint: SpiderHint;
  readonly startTime: number;
}

const DRAG_THRESHOLD_PX = 4;
const TOUCH_LIFT_OFFSET_PX = -28;
const DOUBLE_TAP_MS = 360;
const DOUBLE_TAP_DIST_PX = 20;
const HINT_PHASE_MS = 450;
const HINT_TOTAL_MS = 950;

export class SpiderRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: SpiderEngine;
  private readonly callbacks: SpiderRendererCallbacks;
  private readonly sound: SpiderSoundEngine;
  private readonly feltPattern: CanvasPattern | null;
  private readonly invertScratch: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  };

  private atlas: CardAtlas;
  private backId: number = DEFAULT_BACK_ID;
  private labels: SpiderScoreLabels = { score: 'Punti:', moves: 'Mosse:' };
  private tableW = 800;
  private tableH = 540;
  private drag: DragState | null = null;
  private lastTap: TapRecord | null = null;
  private activeHint: ActiveHintState | null = null;
  private flights: FlightCard[] = [];
  private animRafId = 0;
  private pendingWinAfterFlights = false;
  private celebration: CelebrationHandle | null = null;
  private rafScheduled = false;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    engine: SpiderEngine,
    callbacks: SpiderRendererCallbacks = {},
    initialAtlas?: CardAtlas,
    initialBackId: number = DEFAULT_BACK_ID,
    initialLabels?: SpiderScoreLabels,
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
    if (initialLabels) {
      this.labels = initialLabels;
    }
    this.sound = new SpiderSoundEngine(engine.getState().options.sound);
    this.feltPattern = createSpiderFeltPattern(ctx);
    this.invertScratch = createOffscreenCardCanvas();

    this.attachEvents();
    this.syncCanvasDimensions();
    this.renderNow();
    this.emitHud();
  }

  resize(tableW: number, tableH: number): void {
    const w = Math.max(SPIDER_MIN_LOGICAL_W, Math.floor(tableW));
    const h = Math.max(SPIDER_MIN_LOGICAL_H, Math.floor(tableH));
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

  setLabels(labels: SpiderScoreLabels): void {
    this.labels = labels;
    this.renderNow();
  }

  newGame(seed?: number, difficulty?: SpiderDifficulty): void {
    this.cancelTransientVisuals();
    this.engine.newGame(seed, difficulty);
    this.renderNow();
    this.emitHud();
  }

  restartGame(): void {
    this.cancelTransientVisuals();
    this.engine.restartGame();
    this.renderNow();
    this.emitHud();
  }

  setDifficulty(difficulty: SpiderDifficulty, seed?: number): void {
    this.cancelTransientVisuals();
    this.engine.setDifficulty(difficulty, seed);
    this.renderNow();
    this.emitHud();
  }

  applyOptions(options: SpiderOptions): void {
    this.engine.applyOptions(options);
    this.sound.setEnabled(options.sound);
    this.renderNow();
    this.emitHud();
  }

  resetStats(difficulty?: SpiderDifficulty): void {
    this.engine.resetStats(difficulty);
    this.emitHud();
  }

  loadSavedGame(raw: unknown): boolean {
    const ok = this.engine.loadSerializedGame(raw);
    if (!ok) {
      return false;
    }
    this.cancelTransientVisuals();
    this.renderNow();
    this.emitHud();
    return true;
  }

  undo(): boolean {
    if (this.celebration) {
      return false;
    }
    this.clearHint();
    this.clearFlights();
    this.drag = null;
    const ok = this.engine.undo();
    if (ok) {
      this.sound.playCardMove();
      this.renderNow();
      this.emitHud();
    }
    return ok;
  }

  dealRow(): boolean {
    if (this.celebration) {
      return false;
    }
    this.clearHint();
    this.clearFlights();
    this.drag = null;

    const prevState = this.engine.getState();
    const prevLayout = computeSpiderLayout(this.tableW, this.tableH, prevState);
    const prevCompletedCount = prevState.completedRuns.length;

    const result = this.engine.dealStockRow();
    if (result.status === 'empty_column') {
      this.sound.playInvalid();
      this.callbacks.onDealBlocked?.();
      return false;
    }
    if (result.status !== 'dealt') {
      return false;
    }

    this.sound.playDealRow();
    const nextState = this.engine.getState();
    const nextLayout = computeSpiderLayout(this.tableW, this.tableH, nextState);

    if (nextState.options.animateDeal) {
      const stockOrigin =
        prevLayout.stock.piles[prevLayout.stock.piles.length - 1] ?? {
          x: prevLayout.colXs[9]!,
          y: prevLayout.bottomY,
          w: CARD_W,
          h: CARD_H,
        };
      const now = performance.now();
      for (let col = 0; col < 10; col++) {
        const dealt = result.dealtCards[col];
        const colCards = nextLayout.tableau[col]!.cards;
        const destCard = colCards[colCards.length - 1];
        if (dealt && destCard && !result.completedCols.includes(col)) {
          this.flights.push({
            cardId: dealt.cardId,
            fromX: stockOrigin.x,
            fromY: stockOrigin.y,
            toX: destCard.rect.x,
            toY: destCard.rect.y,
            startTime: now + col * 24,
            durationMs: 155,
            hideColTop: col,
          });
        }
      }

      if (result.completedCols.length > 0) {
        this.enqueueCompletedRunFlights(
          prevLayout,
          nextState,
          nextLayout,
          prevCompletedCount,
          result.completedCols,
          now + 180,
        );
      }

      if (result.won) {
        this.pendingWinAfterFlights = true;
      }

      if (this.flights.length > 0) {
        this.startAnimLoop();
      } else if (result.won) {
        this.maybeStartCelebration();
      }
    } else if (result.won) {
      this.maybeStartCelebration();
    }

    if (result.completedCols.length > 0) {
      this.sound.playRunComplete();
    }

    this.renderNow();
    this.emitHud();
    return true;
  }

  showHint(): boolean {
    if (this.celebration || this.engine.getState().won) {
      return false;
    }
    this.clearFlights();
    const hint = this.engine.cycleHint();
    if (!hint) {
      this.sound.playInvalid();
      this.callbacks.onNoHint?.();
      this.renderNow();
      return false;
    }
    this.activeHint = {
      hint,
      startTime: performance.now(),
    };
    this.startAnimLoop();
    this.renderNow();
    return true;
  }

  interruptCelebration(): boolean {
    if (!this.celebration) {
      return false;
    }
    this.stopCelebration(true);
    return true;
  }

  getState(): SpiderGameState {
    return this.engine.getState();
  }

  getHudSnapshot(): SpiderHudSnapshot {
    return this.engine.getHudSnapshot();
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelTransientVisuals();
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

  private clearHint(): void {
    this.activeHint = null;
  }

  private clearFlights(): void {
    this.flights = [];
    this.pendingWinAfterFlights = false;
  }

  private cancelTransientVisuals(): void {
    this.stopCelebration(false);
    this.clearHint();
    this.clearFlights();
    if (this.animRafId) {
      cancelAnimationFrame(this.animRafId);
      this.animRafId = 0;
    }
    this.drag = null;
    this.lastTap = null;
  }

  private enqueueCompletedRunFlights(
    prevLayout: SpiderTableLayout,
    nextState: SpiderGameState,
    nextLayout: SpiderTableLayout,
    prevCompletedCount: number,
    completedCols: readonly number[],
    baseTime: number,
  ): void {
    for (let i = 0; i < completedCols.length; i++) {
      const col = completedCols[i]!;
      const runIdx = prevCompletedCount + i;
      const run = nextState.completedRuns[runIdx];
      const destRect = nextLayout.completed.piles[runIdx];
      if (!run || !destRect) {
        continue;
      }
      const sourceRect = prevLayout.tableau[col]?.dropRect ?? destRect;
      const kingId = run.suit * 13 + 13;
      this.flights.push({
        cardId: kingId,
        fromX: sourceRect.x,
        fromY: sourceRect.y,
        toX: destRect.x,
        toY: destRect.y,
        startTime: baseTime + i * 70,
        durationMs: 240,
        hideCompletedIdx: runIdx,
      });
    }
  }

  private startAnimLoop(): void {
    if (this.animRafId || this.destroyed) {
      return;
    }
    const tick = (now: number) => {
      this.animRafId = 0;
      if (this.destroyed || this.celebration) {
        return;
      }

      if (this.activeHint && now - this.activeHint.startTime >= HINT_TOTAL_MS) {
        this.activeHint = null;
      }

      if (this.flights.length > 0) {
        this.flights = this.flights.filter(
          (f) => now < f.startTime + f.durationMs,
        );
      }

      this.renderNow(now);

      if (this.flights.length === 0 && this.pendingWinAfterFlights) {
        this.pendingWinAfterFlights = false;
        this.maybeStartCelebration();
        return;
      }

      if (this.activeHint || this.flights.length > 0) {
        this.animRafId = requestAnimationFrame(tick);
      }
    };
    this.animRafId = requestAnimationFrame(tick);
  }

  private scheduleRender(): void {
    if (this.rafScheduled || this.destroyed || this.celebration) {
      return;
    }
    this.rafScheduled = true;
    requestAnimationFrame((now) => {
      this.rafScheduled = false;
      if (!this.destroyed && !this.celebration) {
        this.renderNow(now);
      }
    });
  }

  private stopCelebration(notifyWin: boolean): void {
    if (this.celebration) {
      const handle = this.celebration;
      this.celebration = null;
      handle.stop();
      this.renderNow();
      if (notifyWin) {
        this.callbacks.onWinReady?.(this.engine.getHudSnapshot());
      }
    }
  }

  private maybeStartCelebration(): void {
    const state = this.engine.getState();
    if (!state.won || this.celebration) {
      return;
    }
    this.emitHud();
    this.sound.playWinFanfare();
    this.celebration = startSpiderCelebration(
      this.canvas,
      this.tableW,
      this.tableH,
      () => this.renderBaseScene(performance.now()),
      () => {
        if (this.celebration) {
          this.celebration = null;
          this.renderNow();
          this.callbacks.onWinReady?.(this.engine.getHudSnapshot());
        }
      },
    );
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

  private drawHighlightBox(rect: Rect, primary = '#FFFF00'): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
    ctx.restore();
  }

  private renderBaseScene(now: number): void {
    const state = this.engine.getState();
    const layout = computeSpiderLayout(this.tableW, this.tableH, state);
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // 1. Felt background
    ctx.fillStyle = this.feltPattern ?? SPIDER_FELT_BASE_HEX;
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

    const hiddenFlightCols = new Set<number>();
    const hiddenCompleted = new Set<number>();
    for (const f of this.flights) {
      if (f.hideColTop !== undefined) {
        hiddenFlightCols.add(f.hideColTop);
      }
      if (f.hideCompletedIdx !== undefined) {
        hiddenCompleted.add(f.hideCompletedIdx);
      }
    }

    const hint = this.activeHint;
    const hintElapsed = hint ? now - hint.startTime : -1;
    const hintPhase = hint
      ? hintElapsed < HINT_PHASE_MS
        ? 1
        : 2
      : 0;

    // 2. Tableau 10 columns
    for (let col = 0; col < 10; col++) {
      const colLayout = layout.tableau[col]!;
      const isOutlineTarget = outlineHighlight?.toCol === col;
      const isHintDestEmpty =
        hintPhase === 2 &&
        hint?.hint.kind === 'move' &&
        hint.hint.toCol === col &&
        colLayout.cards.length === 0;

      if (colLayout.cards.length === 0) {
        drawEmptyColumnOutline(ctx, colLayout.baseRect.x, colLayout.baseRect.y);
        if (isOutlineTarget) {
          this.drawHighlightBox(colLayout.baseRect, '#FFFFFF');
        } else if (isHintDestEmpty) {
          this.drawHighlightBox(colLayout.baseRect, '#FFFF00');
        }
        continue;
      }

      const hideFromIdx =
        activeDrag && activeDrag.fromCol === col
          ? activeDrag.cardIndex
          : Number.POSITIVE_INFINITY;

      const visibleEnd = hiddenFlightCols.has(col)
        ? colLayout.cards.length - 1
        : colLayout.cards.length;

      for (let i = 0; i < visibleEnd; i++) {
        if (i >= hideFromIdx) {
          break;
        }
        const cl = colLayout.cards[i]!;
        const sprite = cl.faceUp ? this.getFaceSprite(cl.card.cardId) : backSprite;
        const isLast = i === visibleEnd - 1;

        const isHintSrc =
          hintPhase === 1 &&
          hint?.hint.kind === 'move' &&
          hint.hint.fromCol === col &&
          i >= hint.hint.cardIndex;
        const isHintDestTop =
          hintPhase === 2 &&
          hint?.hint.kind === 'move' &&
          hint.hint.toCol === col &&
          isLast;

        if ((isLast && isOutlineTarget) || isHintSrc || isHintDestTop) {
          this.drawInvertedSprite(sprite, cl.rect.x, cl.rect.y);
        } else {
          ctx.drawImage(sprite, cl.rect.x, cl.rect.y);
        }
      }
    }

    // 3. Bottom-left Completed runs (King face-up per completed suit)
    for (let i = 0; i < layout.completed.piles.length; i++) {
      if (hiddenCompleted.has(i)) {
        continue;
      }
      const rect = layout.completed.piles[i]!;
      const run = state.completedRuns[i]!;
      const kingCardId = run.suit * 13 + 13;
      ctx.drawImage(this.getFaceSprite(kingCardId), rect.x, rect.y);
    }

    // 4. Bottom-center Score & Moves box
    if (state.options.showScore) {
      const box = layout.scoreBox;
      ctx.fillStyle = '#007F00';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

      const isTallMobile = this.tableH > this.tableW * 1.15;
      const fontSize = isTallMobile ? 18 : 12;
      const lineOffset = isTallMobile ? 13 : 10;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${fontSize}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const centerX = box.x + Math.floor(box.w / 2);
      ctx.fillText(
        `${this.labels.score}  ${state.score}`,
        centerX,
        box.y + Math.floor(box.h / 2) - lineOffset,
      );
      ctx.fillText(
        `${this.labels.moves}  ${state.moves}`,
        centerX,
        box.y + Math.floor(box.h / 2) + lineOffset,
      );
    }

    // 5. Bottom-right Stock piles
    for (let i = 0; i < layout.stock.piles.length; i++) {
      const rect = layout.stock.piles[i]!;
      const isHintDeal =
        hint &&
        hint.hint.kind === 'deal' &&
        i === layout.stock.piles.length - 1;
      if (isHintDeal) {
        this.drawInvertedSprite(backSprite, rect.x, rect.y);
      } else {
        ctx.drawImage(backSprite, rect.x, rect.y);
      }
    }
  }

  renderNow(now: number = performance.now()): void {
    this.renderBaseScene(now);
    const ctx = this.ctx;
    const state = this.engine.getState();

    // 6. Active Flight animations (dealing or completed K..A sweep)
    for (const f of this.flights) {
      if (now < f.startTime) {
        ctx.drawImage(this.getBackSprite(), f.fromX, f.fromY);
        continue;
      }
      const rawT = Math.min(1, (now - f.startTime) / f.durationMs);
      const t = 1 - (1 - rawT) * (1 - rawT);
      const x = Math.round(f.fromX + (f.toX - f.fromX) * t);
      const y = Math.round(f.fromY + (f.toY - f.fromY) * t);
      ctx.drawImage(this.getFaceSprite(f.cardId), x, y);
    }

    // 7. Active Drag layer
    if (this.drag && this.drag.active) {
      const d = this.drag;
      if (state.options.outlineDragging) {
        const totalH = CARD_H + (d.cards.length - 1) * DRAG_DY_UP;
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
            this.getFaceSprite(card.cardId),
            d.x,
            d.y + i * DRAG_DY_UP,
          );
        }
      }
    }
  }

  private toLogicalCoords(e: PointerEvent | MouseEvent): {
    x: number;
    y: number;
  } {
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
    if (this.celebration) {
      this.stopCelebration(true);
      return;
    }
    this.clearHint();
    if (this.flights.length > 0) {
      this.clearFlights();
      this.renderNow();
    }

    const state = this.engine.getState();
    if (state.won) {
      return;
    }

    const { x, y } = this.toLogicalCoords(e);
    const layout = computeSpiderLayout(this.tableW, this.tableH, state);
    const hit = hitTestSpiderTable(layout, state, x, y);
    if (!hit) {
      this.lastTap = null;
      this.renderNow();
      return;
    }

    if (hit.zone === 'stock') {
      this.lastTap = null;
      this.dealRow();
      return;
    }

    if (!hit.faceUp || !hit.movable) {
      this.lastTap = null;
      if (hit.faceUp && !hit.movable) {
        this.sound.playInvalid();
      }
      return;
    }

    const cards = state.tableau[hit.col]!
      .slice(hit.cardIndex)
      .map((item) => item.card);

    this.drag = {
      fromCol: hit.col,
      cardIndex: hit.cardIndex,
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
    const layout = computeSpiderLayout(this.tableW, this.tableH, state);
    const dragRect: Rect = {
      x: d.x,
      y: d.y,
      w: CARD_W,
      h: CARD_H + (d.cards.length - 1) * DRAG_DY_UP,
    };
    d.dropMatch = findBestSpiderDropTarget(
      layout,
      dragRect,
      d.fromCol,
      (toCol) => this.engine.canMoveCards(d.fromCol, d.cardIndex, toCol),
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
        const prevState = this.engine.getState();
        const prevLayout = computeSpiderLayout(
          this.tableW,
          this.tableH,
          prevState,
        );
        const prevCompletedCount = prevState.completedRuns.length;
        const res = this.engine.moveCards(
          d.fromCol,
          d.cardIndex,
          d.dropMatch.toCol,
        );
        if (res.moved) {
          this.handlePostMoveFeedback(prevLayout, prevCompletedCount, res);
        }
      }
      this.renderNow();
      this.emitHud();
      return;
    }

    const { x, y } = this.toLogicalCoords(e);
    const now = performance.now();
    const prev = this.lastTap;
    const isSameOrigin =
      prev !== null &&
      now - prev.time <= DOUBLE_TAP_MS &&
      Math.hypot(x - prev.x, y - prev.y) <= DOUBLE_TAP_DIST_PX &&
      prev.col === d.fromCol &&
      prev.cardIndex === d.cardIndex;

    if (isSameOrigin) {
      this.lastTap = null;
      const prevState = this.engine.getState();
      const prevLayout = computeSpiderLayout(
        this.tableW,
        this.tableH,
        prevState,
      );
      const prevCompletedCount = prevState.completedRuns.length;
      const res = this.engine.autoMove(d.fromCol, d.cardIndex);
      if (res.moved) {
        this.handlePostMoveFeedback(prevLayout, prevCompletedCount, res);
        this.renderNow();
        this.emitHud();
      }
      return;
    }

    this.lastTap = {
      time: now,
      x,
      y,
      col: d.fromCol,
      cardIndex: d.cardIndex,
    };
  };

  private handlePostMoveFeedback(
    prevLayout: SpiderTableLayout,
    prevCompletedCount: number,
    res: { readonly completedCols: readonly number[]; readonly won: boolean },
  ): void {
    this.sound.playCardMove();
    const nextState = this.engine.getState();
    const nextLayout = computeSpiderLayout(this.tableW, this.tableH, nextState);

    if (res.completedCols.length > 0) {
      this.sound.playRunComplete();
      if (nextState.options.animateDeal) {
        this.enqueueCompletedRunFlights(
          prevLayout,
          nextState,
          nextLayout,
          prevCompletedCount,
          res.completedCols,
          performance.now(),
        );
        if (res.won) {
          this.pendingWinAfterFlights = true;
        }
        this.startAnimLoop();
        return;
      }
    }

    if (res.won) {
      this.maybeStartCelebration();
    }
  }

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.drag && this.drag.pointerId === e.pointerId) {
      this.drag = null;
      this.renderNow();
    }
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
  }

  private detachEvents(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
  }
}
