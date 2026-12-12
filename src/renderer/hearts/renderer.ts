import {
  HeartsEngine,
  type Card,
  type CollectTrickResult,
  type HeartsHudSnapshot,
  type HeartsSpeed,
  type Seat,
} from '../../core/hearts';
import {
  CARD_H,
  CARD_W,
  DEFAULT_BACK_ID,
  createDefaultCardAtlas,
  type CardAtlas,
} from '../solitaire';
import {
  DEFAULT_TABLE_H,
  DEFAULT_TABLE_W,
  FELT_COLOR,
  cardHandPosition,
  computeHeartsLayout,
  hitTestSouthCard,
  type ActionButtonLayout,
  type HeartsTableLayout,
  type Point,
} from './layout';
import { HeartsSoundEngine } from './sound';

export interface HeartsRendererCallbacks {
  onHudChange?: (hud: HeartsHudSnapshot) => void;
  onLayoutChange?: (actionButton: ActionButtonLayout) => void;
  onHandEnd?: (result: CollectTrickResult, hud: HeartsHudSnapshot) => void;
}

interface FlyingCardAnim {
  readonly seat: Seat;
  readonly card: Card;
  readonly from: Point;
  readonly to: Point;
  readonly startTime: number;
  readonly durationMs: number;
}

interface SweepCardItem {
  readonly card: Card;
  readonly from: Point;
}

interface SweepAnim {
  readonly cards: readonly SweepCardItem[];
  readonly winner: Seat;
  readonly to: Point;
  readonly startTime: number;
  readonly durationMs: number;
}

const SPEED_MULTIPLIER: Readonly<Record<HeartsSpeed, number>> = {
  slow: 1.6,
  normal: 1.0,
  fast: 0.55,
};

const BASE_AI_THINK_MS = 320;
const BASE_FLY_MS = 180;
const BASE_TRICK_HOLD_MS = 750;
const BASE_SWEEP_MS = 280;

function easeOutCubic(t: number): number {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

export class HeartsRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: HeartsEngine;
  private readonly callbacks: HeartsRendererCallbacks;
  private readonly sound = new HeartsSoundEngine();

  private atlas: CardAtlas;
  private backId: number = DEFAULT_BACK_ID;
  private speed: HeartsSpeed = 'normal';
  private names: [string, string, string, string] = [
    'Giocatore',
    'Elena',
    'Marco',
    'Sofia',
  ];

  private tableW = DEFAULT_TABLE_W;
  private tableH = DEFAULT_TABLE_H;
  private hoveredCardId: number | null = null;
  private lastLayout: HeartsTableLayout | null = null;

  private flyAnim: FlyingCardAnim | null = null;
  private sweepAnim: SweepAnim | null = null;
  private aiTimerId: number | null = null;
  private holdTimerId: number | null = null;
  private rafId: number | null = null;
  private rafRequested = false;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    engine: HeartsEngine,
    callbacks: HeartsRendererCallbacks = {},
    initialAtlas?: CardAtlas,
    initialBackId: number = DEFAULT_BACK_ID,
    initialSpeed: HeartsSpeed = 'normal',
    initialSound = true,
    initialNames?: readonly [string, string, string, string],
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
    this.speed = initialSpeed;
    this.sound.setEnabled(initialSound);
    if (initialNames) {
      this.names = [
        initialNames[0],
        initialNames[1],
        initialNames[2],
        initialNames[3],
      ];
    }

    this.attachEvents();
    this.syncCanvasDimensions();
    this.renderNow();
    this.emitHud();
    this.maybeScheduleAiOrTrick();
  }

  setAtlas(atlas: CardAtlas): void {
    this.atlas = atlas;
    this.requestRender();
  }

  setBackId(backId: number): void {
    this.backId = backId;
    this.requestRender();
  }

  setSpeed(speed: HeartsSpeed): void {
    this.speed = speed;
  }

  setSoundEnabled(enabled: boolean): void {
    this.sound.setEnabled(enabled);
  }

  setPlayerNames(names: readonly [string, string, string, string]): void {
    if (
      this.names[0] === names[0] &&
      this.names[1] === names[1] &&
      this.names[2] === names[2] &&
      this.names[3] === names[3]
    ) {
      return;
    }
    this.names = [names[0], names[1], names[2], names[3]];
    this.requestRender();
  }

  resize(tableW: number, tableH: number): void {
    const w = Math.max(320, Math.floor(tableW));
    const h = Math.max(300, Math.floor(tableH));
    if (w === this.tableW && h === this.tableH) {
      return;
    }
    this.tableW = w;
    this.tableH = h;
    this.syncCanvasDimensions();
    this.renderNow();
  }

  newGame(seed?: number): void {
    this.clearPendingTimers();
    this.flyAnim = null;
    this.sweepAnim = null;
    this.hoveredCardId = null;
    this.engine.newGame(seed);
    this.renderNow();
    this.emitHud();
    this.maybeScheduleAiOrTrick();
  }

  dealNextHand(): void {
    if (!this.engine.dealNextHand()) {
      return;
    }
    this.clearPendingTimers();
    this.flyAnim = null;
    this.sweepAnim = null;
    this.hoveredCardId = null;
    this.sound.playPassSwap();
    this.renderNow();
    this.emitHud();
    this.maybeScheduleAiOrTrick();
  }

  confirmPass(): void {
    if (!this.engine.confirmPass()) {
      return;
    }
    this.hoveredCardId = null;
    this.sound.playPassSwap();
    this.renderNow();
    this.emitHud();
  }

  acceptReceivedCards(): void {
    if (!this.engine.acceptReceivedCards()) {
      return;
    }
    this.hoveredCardId = null;
    this.sound.playCardSlide();
    this.renderNow();
    this.emitHud();
    this.maybeScheduleAiOrTrick();
  }

  destroy(): void {
    this.destroyed = true;
    this.clearPendingTimers();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.detachEvents();
    this.sound.destroy();
  }

  private scaledMs(base: number): number {
    return Math.max(40, Math.round(base * SPEED_MULTIPLIER[this.speed]));
  }

  private clearPendingTimers(): void {
    if (this.aiTimerId !== null) {
      window.clearTimeout(this.aiTimerId);
      this.aiTimerId = null;
    }
    if (this.holdTimerId !== null) {
      window.clearTimeout(this.holdTimerId);
      this.holdTimerId = null;
    }
  }

  private syncCanvasDimensions(): void {
    if (this.canvas.width !== this.tableW || this.canvas.height !== this.tableH) {
      this.canvas.width = this.tableW;
      this.canvas.height = this.tableH;
    }
    this.ctx.imageSmoothingEnabled = false;
  }

  private requestRender(): void {
    if (this.destroyed || this.rafRequested) {
      return;
    }
    this.rafRequested = true;
    this.rafId = requestAnimationFrame(() => {
      this.rafRequested = false;
      this.rafId = null;
      if (!this.destroyed) {
        this.renderNow();
      }
    });
  }

  private emitHud(): void {
    this.callbacks.onHudChange?.(this.engine.getHudSnapshot());
  }

  private computeCurrentLayout(): HeartsTableLayout {
    const state = this.engine.getState();
    const liftedIds = new Set<number>();
    if (state.phase === 'passing') {
      for (const id of state.selectedPassIds) liftedIds.add(id);
    } else if (state.phase === 'pass_review') {
      for (const id of state.receivedCardIds) liftedIds.add(id);
    }

    const interactiveIds = new Set<number>();
    if (state.phase === 'passing') {
      for (const card of state.hands[0]) interactiveIds.add(card.id);
    } else if (state.phase === 'playing' && state.turnSeat === 0) {
      for (const id of this.engine.getLegalCardIdsForSeat(0)) {
        interactiveIds.add(id);
      }
    }

    const layout = computeHeartsLayout(this.tableW, this.tableH, {
      hands: state.hands,
      liftedCardIds: liftedIds,
      interactiveCardIds: interactiveIds,
      hoveredCardId: this.hoveredCardId,
      aiPassCounts: [
        state.aiPassIds[0].length,
        state.aiPassIds[1].length,
        state.aiPassIds[2].length,
        state.aiPassIds[3].length,
      ],
      showAiPassDots: state.phase === 'passing',
    });

    const prevBtn = this.lastLayout?.actionButton;
    this.lastLayout = layout;
    if (
      !prevBtn ||
      prevBtn.x !== layout.actionButton.x ||
      prevBtn.y !== layout.actionButton.y ||
      prevBtn.w !== layout.actionButton.w ||
      prevBtn.h !== layout.actionButton.h ||
      prevBtn.leftPct !== layout.actionButton.leftPct ||
      prevBtn.topPct !== layout.actionButton.topPct ||
      prevBtn.widthPct !== layout.actionButton.widthPct ||
      prevBtn.heightPct !== layout.actionButton.heightPct
    ) {
      this.callbacks.onLayoutChange?.(layout.actionButton);
    }
    return layout;
  }

  private renderNow(): void {
    const now = performance.now();
    const layout = this.computeCurrentLayout();
    const state = this.engine.getState();
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // Green felt background
    ctx.fillStyle = FELT_COLOR;
    ctx.fillRect(0, 0, layout.tableW, layout.tableH);

    const backSprite =
      this.atlas.backs.get(this.backId) ??
      this.atlas.backs.get(DEFAULT_BACK_ID);

    // Draw AI opponent card backs + optional pass dots
    if (backSprite) {
      for (const item of layout.westCards) {
        ctx.drawImage(backSprite, item.x, item.y);
        if (item.dotPos) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(item.dotPos.x, item.dotPos.y, 2, 2);
        }
      }
      for (const item of layout.northCards) {
        ctx.drawImage(backSprite, item.x, item.y);
        if (item.dotPos) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(item.dotPos.x, item.dotPos.y, 2, 2);
        }
      }
      for (const item of layout.eastCards) {
        ctx.drawImage(backSprite, item.x, item.y);
        if (item.dotPos) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(item.dotPos.x, item.dotPos.y, 2, 2);
        }
      }
    }

    // Draw South face-up fan
    for (const item of layout.southCards) {
      const face = this.atlas.faces.get(item.card.id);
      if (face) {
        ctx.drawImage(face, item.x, item.y);
      }
    }

    // Draw Player Name labels
    ctx.font = 'bold 11px Tahoma, Arial, sans-serif';
    ctx.textBaseline = 'alphabetic';
    for (const lbl of layout.labels) {
      const isTurn = state.phase === 'playing' && state.turnSeat === lbl.seat;
      const labelText = this.names[lbl.seat];
      ctx.textAlign = lbl.align;
      if (isTurn) {
        ctx.fillStyle = '#002800';
        ctx.fillText(labelText, lbl.x + 1, lbl.y + 1);
        ctx.fillStyle = '#FFFF80';
      } else {
        ctx.fillStyle = '#000000';
      }
      ctx.fillText(labelText, lbl.x, lbl.y);
    }

    // Draw center trick cards (including active fly-in card)
    let animActive = false;
    if (this.flyAnim) {
      const elapsed = now - this.flyAnim.startTime;
      const t = Math.min(1, elapsed / this.flyAnim.durationMs);
      if (t >= 1) {
        this.flyAnim = null;
      } else {
        animActive = true;
      }
    }

    for (const played of state.currentTrick) {
      const face = this.atlas.faces.get(played.card.id);
      if (!face) continue;

      if (this.flyAnim && this.flyAnim.card.id === played.card.id) {
        const t = easeOutCubic(
          (now - this.flyAnim.startTime) / this.flyAnim.durationMs,
        );
        const ix = Math.round(
          this.flyAnim.from.x + (this.flyAnim.to.x - this.flyAnim.from.x) * t,
        );
        const iy = Math.round(
          this.flyAnim.from.y + (this.flyAnim.to.y - this.flyAnim.from.y) * t,
        );
        ctx.drawImage(face, ix, iy);
      } else {
        const slot = layout.trickSlots[played.seat];
        ctx.drawImage(face, slot.x, slot.y);
      }
    }

    // Draw trick sweep animation toward winner
    if (this.sweepAnim) {
      const elapsed = now - this.sweepAnim.startTime;
      const rawT = Math.min(1, elapsed / this.sweepAnim.durationMs);
      if (rawT >= 1) {
        const finished = this.sweepAnim;
        this.sweepAnim = null;
        this.finishSweepCollection(finished);
        return;
      }
      animActive = true;
      const eased = easeOutCubic(rawT);
      const alpha = rawT > 0.65 ? Math.max(0, 1 - (rawT - 0.65) / 0.35) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const item of this.sweepAnim.cards) {
        const face = this.atlas.faces.get(item.card.id);
        if (!face) continue;
        const sx = Math.round(
          item.from.x + (this.sweepAnim.to.x - item.from.x) * eased,
        );
        const sy = Math.round(
          item.from.y + (this.sweepAnim.to.y - item.from.y) * eased,
        );
        ctx.drawImage(face, sx, sy);
      }
      ctx.restore();
    }

    if (animActive) {
      this.requestRender();
    }
  }

  private finishSweepCollection(_sweep: SweepAnim): void {
    const result = this.engine.collectTrick();
    this.renderNow();
    const hud = this.engine.getHudSnapshot();
    this.emitHud();

    if (result?.handEnded) {
      if (result.moonShooter !== null) {
        this.sound.playMoonShot();
      } else if (result.gameOver) {
        this.sound.playGameOver(result.winners.includes(0));
      }
      this.callbacks.onHandEnd?.(result, hud);
      return;
    }

    this.maybeScheduleAiOrTrick();
  }

  private maybeScheduleAiOrTrick(): void {
    if (this.destroyed || this.sweepAnim !== null) {
      return;
    }
    const state = this.engine.getState();

    if (state.phase === 'trick_complete' && state.trickWinner !== null) {
      if (this.holdTimerId === null) {
        const delay = this.scaledMs(BASE_TRICK_HOLD_MS);
        this.holdTimerId = window.setTimeout(() => {
          this.holdTimerId = null;
          if (!this.destroyed) {
            this.beginTrickSweep();
          }
        }, delay);
      }
      return;
    }

    if (state.phase === 'playing' && state.turnSeat !== 0) {
      if (this.aiTimerId === null) {
        const delay = this.scaledMs(BASE_AI_THINK_MS);
        this.aiTimerId = window.setTimeout(() => {
          this.aiTimerId = null;
          if (!this.destroyed) {
            this.executeAiStep();
          }
        }, delay);
      }
    }
  }

  private executeAiStep(): void {
    const before = this.engine.getState();
    if (before.phase !== 'playing' || before.turnSeat === 0) {
      return;
    }
    const seat = before.turnSeat;
    const layout = this.lastLayout ?? this.computeCurrentLayout();
    const handLen = before.hands[seat].length;
    const midIdx = Math.floor(handLen / 2);
    const origin = cardHandPosition(seat, midIdx, handLen, layout);

    const res = this.engine.stepAiTurn();
    if (!res || !res.ok) {
      return;
    }

    this.triggerCardPlayEffects(seat, res.card, origin, res);
    this.renderNow();
    this.emitHud();
    this.maybeScheduleAiOrTrick();
  }

  private triggerCardPlayEffects(
    seat: Seat,
    card: Card,
    from: Point,
    res: { justBrokeHearts: boolean; playedQueenOfSpades: boolean },
  ): void {
    const layout = this.lastLayout ?? this.computeCurrentLayout();
    const to = layout.trickSlots[seat];
    this.flyAnim = {
      seat,
      card,
      from,
      to,
      startTime: performance.now(),
      durationMs: this.scaledMs(BASE_FLY_MS),
    };

    if (res.playedQueenOfSpades) {
      this.sound.playQueenOfSpades();
    } else if (res.justBrokeHearts) {
      this.sound.playHeartsBroken();
    } else {
      this.sound.playCardSlide();
    }
  }

  private beginTrickSweep(): void {
    const state = this.engine.getState();
    if (state.phase !== 'trick_complete' || state.trickWinner === null) {
      return;
    }
    const layout = this.lastLayout ?? this.computeCurrentLayout();
    const cards: SweepCardItem[] = state.currentTrick.map((p) => ({
      card: p.card,
      from: layout.trickSlots[p.seat],
    }));

    this.flyAnim = null;
    this.sound.playTrickCollect(state.trickWinner === 0);
    this.sweepAnim = {
      cards,
      winner: state.trickWinner,
      to: layout.sweepTargets[state.trickWinner],
      startTime: performance.now(),
      durationMs: this.scaledMs(BASE_SWEEP_MS),
    };
    this.requestRender();
  }

  private clientToLogical(clientX: number, clientY: number): Point {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0 };
    }
    return {
      x: ((clientX - rect.left) * this.tableW) / rect.width,
      y: ((clientY - rect.top) * this.tableH) / rect.height,
    };
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.hoveredCardId !== null) {
        this.hoveredCardId = null;
        this.requestRender();
      }
      return;
    }
    const layout = this.lastLayout ?? this.computeCurrentLayout();
    const pt = this.clientToLogical(e.clientX, e.clientY);
    const hit = hitTestSouthCard(pt.x, pt.y, layout);
    const nextHover = hit ? hit.card.id : null;
    if (nextHover !== this.hoveredCardId) {
      this.hoveredCardId = nextHover;
      this.requestRender();
    }
  };

  private readonly onPointerLeave = (): void => {
    if (this.hoveredCardId !== null) {
      this.hoveredCardId = null;
      this.requestRender();
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    const state = this.engine.getState();

    // Allow clicking anywhere on felt to skip trick hold pause
    if (state.phase === 'trick_complete' && this.sweepAnim === null) {
      if (this.holdTimerId !== null) {
        window.clearTimeout(this.holdTimerId);
        this.holdTimerId = null;
      }
      this.beginTrickSweep();
      return;
    }

    const layout = this.lastLayout ?? this.computeCurrentLayout();
    const pt = this.clientToLogical(e.clientX, e.clientY);
    const hit = hitTestSouthCard(pt.x, pt.y, layout);
    if (!hit) {
      return;
    }

    if (state.phase === 'passing') {
      if (this.engine.togglePassCard(hit.card.id)) {
        this.sound.playCardSlide();
        this.renderNow();
        this.emitHud();
      }
      return;
    }

    if (state.phase === 'playing' && state.turnSeat === 0) {
      const origin: Point = { x: hit.x, y: hit.y };
      const res = this.engine.playCard(0, hit.card.id);
      if (!res.ok) {
        this.emitHud();
        return;
      }
      this.hoveredCardId = null;
      this.triggerCardPlayEffects(0, res.card, origin, res);
      this.renderNow();
      this.emitHud();
      this.maybeScheduleAiOrTrick();
    }
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
  }

  private detachEvents(): void {
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
  }
}
