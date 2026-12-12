import {
  MinesweeperEngine,
  type BoardConfig,
  type DifficultyId,
  type MinesweeperHudSnapshot,
} from '../../core/minesweeper';
import {
  TILE_SIZE,
  computeDisplaySize,
  computeMinesweeperLayout,
  hitTestMinesweeper,
  type DisplaySizeResult,
  type MinesweeperHitTarget,
  type MinesweeperLayout,
} from './layout';
import {
  drawBoardChrome,
  drawCellTile,
  drawLedDisplay,
  drawSmileyButton,
  type SmileyMood,
} from './sprites';
import { resolvePalette, type MinesweeperThemeId } from './theme';

export type TouchActionMode = 'dig' | 'flag';

export interface MinesweeperRendererCallbacks {
  onHudChange?: (hud: MinesweeperHudSnapshot) => void;
  onWin?: (hud: MinesweeperHudSnapshot) => void;
  onLose?: (hud: MinesweeperHudSnapshot) => void;
}

const TOUCH_MOVE_CANCEL_PX = 10;
const TOUCH_LONG_PRESS_MS = 380;

export class MinesweeperRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: MinesweeperEngine;
  private readonly callbacks: MinesweeperRendererCallbacks;

  private layout: MinesweeperLayout;
  private themeId: MinesweeperThemeId;
  private colorEnabled: boolean;
  private touchMode: TouchActionMode = 'dig';

  private rafScheduled = false;
  private destroyed = false;

  private leftDown = false;
  private rightDown = false;
  private middleDown = false;
  private chordActive = false;
  private suppressNextLeftUp = false;
  private trackingSmiley = false;
  private smileyPressed = false;
  private pressedCell: { row: number; col: number } | null = null;

  private activeTouchId: number | null = null;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchTarget: MinesweeperHitTarget = { kind: 'none' };
  private longPressTimer: number | null = null;
  private longPressTriggered = false;

  constructor(
    canvas: HTMLCanvasElement,
    engine: MinesweeperEngine,
    callbacks: MinesweeperRendererCallbacks = {},
    options: {
      themeId?: MinesweeperThemeId;
      colorEnabled?: boolean;
    } = {},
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
    this.themeId = options.themeId ?? 'mines';
    this.colorEnabled = options.colorEnabled ?? true;

    const cfg = engine.getConfig();
    this.layout = computeMinesweeperLayout(cfg.rows, cfg.cols);

    this.syncCanvasDimensions();
    this.attachEvents();
    this.renderNow();
    this.emitHud();
  }

  getLayout(): MinesweeperLayout {
    return this.layout;
  }

  syncDisplaySize(
    availW: number,
    availH: number,
    allowUpscale: boolean,
    continuousUpscale = false,
  ): DisplaySizeResult {
    const size = computeDisplaySize(
      this.layout.canvasW,
      this.layout.canvasH,
      availW,
      availH,
      allowUpscale,
      continuousUpscale,
    );
    this.canvas.style.width = `${size.cssW}px`;
    this.canvas.style.height = `${size.cssH}px`;
    this.canvas.style.imageRendering = size.scale < 1 ? 'auto' : 'pixelated';
    return size;
  }

  newGame(seed?: number): void {
    this.resetInputState();
    this.engine.newGame(seed);
    this.renderNow();
    this.emitHud();
  }

  setDifficulty(
    difficulty: DifficultyId,
    custom?: BoardConfig,
    seed?: number,
  ): void {
    this.resetInputState();
    this.engine.setDifficulty(difficulty, custom, seed);
    const cfg = this.engine.getConfig();
    this.layout = computeMinesweeperLayout(cfg.rows, cfg.cols);
    this.syncCanvasDimensions();
    this.renderNow();
    this.emitHud();
  }

  setMarksEnabled(enabled: boolean): void {
    this.engine.setMarksEnabled(enabled);
    this.emitHud();
  }

  setColorEnabled(enabled: boolean): void {
    if (this.colorEnabled === enabled) {
      return;
    }
    this.colorEnabled = enabled;
    this.scheduleRender();
  }

  setTheme(themeId: MinesweeperThemeId): void {
    if (this.themeId === themeId) {
      return;
    }
    this.themeId = themeId;
    this.scheduleRender();
  }

  setTouchMode(mode: TouchActionMode): void {
    this.touchMode = mode;
  }

  tickSecond(): void {
    if (this.engine.tickSecond()) {
      this.scheduleRender();
      this.emitHud();
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.clearLongPressTimer();
    this.detachEvents();
  }

  private syncCanvasDimensions(): void {
    if (this.canvas.width !== this.layout.canvasW) {
      this.canvas.width = this.layout.canvasW;
    }
    if (this.canvas.height !== this.layout.canvasH) {
      this.canvas.height = this.layout.canvasH;
    }
    this.ctx.imageSmoothingEnabled = false;
  }

  private emitHud(): void {
    this.callbacks.onHudChange?.(this.engine.getHudSnapshot());
  }

  private applyRevealResult(res: ReturnType<MinesweeperEngine['reveal']>): void {
    if (!res.changed) {
      this.scheduleRender();
      return;
    }
    this.renderNow();
    const hud = this.engine.getHudSnapshot();
    this.callbacks.onHudChange?.(hud);
    if (hud.status === 'won') {
      this.callbacks.onWin?.(hud);
    } else if (hud.status === 'lost') {
      this.callbacks.onLose?.(hud);
    }
  }

  private scheduleRender(): void {
    if (this.destroyed || this.rafScheduled) {
      return;
    }
    this.rafScheduled = true;
    window.requestAnimationFrame(() => {
      this.rafScheduled = false;
      if (!this.destroyed) {
        this.renderNow();
      }
    });
  }

  renderNow(): void {
    const state = this.engine.getState();
    const { theme, palette } = resolvePalette(this.themeId, this.colorEnabled);

    drawBoardChrome(this.ctx, this.layout, palette);

    const remaining = (state.mineCount - state.flaggedCount) | 0;
    drawLedDisplay(
      this.ctx,
      this.layout.leftLedBezelRect.x,
      this.layout.leftLedBezelRect.y,
      this.layout.leftLedBezelRect.w,
      this.layout.leftLedBezelRect.h,
      remaining,
      palette,
    );

    drawLedDisplay(
      this.ctx,
      this.layout.rightLedBezelRect.x,
      this.layout.rightLedBezelRect.y,
      this.layout.rightLedBezelRect.w,
      this.layout.rightLedBezelRect.h,
      state.elapsedSeconds,
      palette,
    );

    const previewSet = new Set<number>();
    if (
      this.pressedCell &&
      (state.status === 'ready' || state.status === 'playing')
    ) {
      if (this.chordActive) {
        for (const idx of this.engine.getChordPreviewIndices(
          this.pressedCell.row,
          this.pressedCell.col,
        )) {
          previewSet.add(idx);
        }
      } else {
        const idx =
          (Math.imul(this.pressedCell.row, state.cols) +
            this.pressedCell.col) |
          0;
        const cell = state.cells[idx];
        if (cell && !cell.revealed && cell.mark !== 'flag') {
          previewSet.add(idx);
        }
      }
    }

    let mood: SmileyMood = 'idle';
    if (this.smileyPressed) {
      mood = 'pressed';
    } else if (state.status === 'won') {
      mood = 'cool';
    } else if (state.status === 'lost') {
      mood = 'dead';
    } else if (
      this.pressedCell &&
      (this.leftDown ||
        this.middleDown ||
        this.chordActive ||
        this.activeTouchId !== null)
    ) {
      mood = 'ouch';
    }

    drawSmileyButton(
      this.ctx,
      this.layout.smileyRect.x,
      this.layout.smileyRect.y,
      mood,
      palette,
    );

    const gridX = this.layout.boardGridRect.x;
    const gridY = this.layout.boardGridRect.y;
    for (let i = 0; i < state.cells.length; i++) {
      const cell = state.cells[i]!;
      drawCellTile(
        this.ctx,
        gridX + cell.col * TILE_SIZE,
        gridY + cell.row * TILE_SIZE,
        cell,
        state.status,
        previewSet.has(i),
        theme.hazardKind,
        palette,
      );
    }
  }

  private clientToLogical(e: PointerEvent): { lx: number; ly: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    return {
      lx: ((e.clientX - rect.left) * this.layout.canvasW) / w,
      ly: ((e.clientY - rect.top) * this.layout.canvasH) / h,
    };
  }

  private clearLongPressTimer(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private resetInputState(): void {
    this.leftDown = false;
    this.rightDown = false;
    this.middleDown = false;
    this.chordActive = false;
    this.suppressNextLeftUp = false;
    this.trackingSmiley = false;
    this.smileyPressed = false;
    this.pressedCell = null;
    this.activeTouchId = null;
    this.touchTarget = { kind: 'none' };
    this.longPressTriggered = false;
    this.clearLongPressTimer();
  }

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleWindowBlur = (): void => {
    this.resetInputState();
    this.scheduleRender();
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    const { lx, ly } = this.clientToLogical(e);
    const hit = hitTestMinesweeper(this.layout, lx, ly);

    if (e.pointerType === 'touch') {
      this.onTouchDown(e, hit);
      return;
    }

    if (e.button === 0) {
      this.leftDown = true;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointer events
      }

      if (this.rightDown) {
        this.chordActive = true;
        this.trackingSmiley = false;
        this.smileyPressed = false;
        this.pressedCell =
          hit.kind === 'cell' ? { row: hit.row, col: hit.col } : null;
        this.scheduleRender();
        return;
      }

      this.suppressNextLeftUp = false;
      if (hit.kind === 'smiley') {
        this.trackingSmiley = true;
        this.smileyPressed = true;
        this.pressedCell = null;
      } else if (hit.kind === 'cell') {
        this.trackingSmiley = false;
        this.smileyPressed = false;
        this.pressedCell = { row: hit.row, col: hit.col };
      } else {
        this.trackingSmiley = false;
        this.smileyPressed = false;
        this.pressedCell = null;
      }
      this.scheduleRender();
      return;
    }

    if (e.button === 2) {
      this.rightDown = true;
      if (this.leftDown) {
        this.chordActive = true;
        this.trackingSmiley = false;
        this.smileyPressed = false;
        this.pressedCell =
          hit.kind === 'cell' ? { row: hit.row, col: hit.col } : null;
        this.scheduleRender();
        return;
      }
      if (hit.kind === 'cell' && this.engine.toggleMark(hit.row, hit.col)) {
        this.scheduleRender();
        this.emitHud();
      }
      return;
    }

    if (e.button === 1) {
      e.preventDefault();
      this.middleDown = true;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      this.chordActive = true;
      this.trackingSmiley = false;
      this.smileyPressed = false;
      this.pressedCell =
        hit.kind === 'cell' ? { row: hit.row, col: hit.col } : null;
      this.scheduleRender();
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.activeTouchId === e.pointerId) {
        const dist = Math.hypot(
          e.clientX - this.touchStartX,
          e.clientY - this.touchStartY,
        );
        if (dist > TOUCH_MOVE_CANCEL_PX) {
          this.clearLongPressTimer();
          this.touchTarget = { kind: 'none' };
          this.smileyPressed = false;
          this.pressedCell = null;
          this.scheduleRender();
        }
      }
      return;
    }

    if (!this.leftDown && !this.middleDown && !this.chordActive) {
      return;
    }

    const { lx, ly } = this.clientToLogical(e);
    const hit = hitTestMinesweeper(this.layout, lx, ly);

    if (this.trackingSmiley) {
      const nextPressed = hit.kind === 'smiley';
      if (nextPressed !== this.smileyPressed) {
        this.smileyPressed = nextPressed;
        this.scheduleRender();
      }
      return;
    }

    const nextCell =
      hit.kind === 'cell' ? { row: hit.row, col: hit.col } : null;
    if (
      nextCell?.row !== this.pressedCell?.row ||
      nextCell?.col !== this.pressedCell?.col
    ) {
      this.pressedCell = nextCell;
      this.scheduleRender();
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    const { lx, ly } = this.clientToLogical(e);
    const hit = hitTestMinesweeper(this.layout, lx, ly);

    if (e.pointerType === 'touch') {
      this.onTouchUp(e, hit);
      return;
    }

    if (e.button === 2) {
      this.rightDown = false;
      if (this.chordActive) {
        this.chordActive = false;
        this.pressedCell = null;
        if (this.leftDown) {
          this.suppressNextLeftUp = true;
        }
        if (hit.kind === 'cell') {
          this.applyRevealResult(this.engine.chord(hit.row, hit.col));
        } else {
          this.scheduleRender();
        }
      }
      return;
    }

    if (e.button === 1) {
      this.middleDown = false;
      if (this.chordActive) {
        this.chordActive = false;
        this.pressedCell = null;
        if (hit.kind === 'cell') {
          this.applyRevealResult(this.engine.chord(hit.row, hit.col));
        } else {
          this.scheduleRender();
        }
      }
      return;
    }

    if (e.button === 0) {
      this.leftDown = false;
      if (this.chordActive) {
        this.chordActive = false;
        this.pressedCell = null;
        if (hit.kind === 'cell') {
          this.applyRevealResult(this.engine.chord(hit.row, hit.col));
        } else {
          this.scheduleRender();
        }
        return;
      }

      if (this.trackingSmiley) {
        this.trackingSmiley = false;
        this.smileyPressed = false;
        if (hit.kind === 'smiley') {
          this.newGame();
        } else {
          this.scheduleRender();
        }
        return;
      }

      this.pressedCell = null;
      if (this.suppressNextLeftUp) {
        this.suppressNextLeftUp = false;
        this.scheduleRender();
        return;
      }

      if (hit.kind === 'cell') {
        this.applyRevealResult(this.engine.reveal(hit.row, hit.col));
      } else {
        this.scheduleRender();
      }
    }
  };

  private readonly handlePointerCancel = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.pointerId === this.activeTouchId) {
        this.resetInputState();
        this.scheduleRender();
      }
      return;
    }
    this.resetInputState();
    this.scheduleRender();
  };

  private onTouchDown(e: PointerEvent, hit: MinesweeperHitTarget): void {
    this.clearLongPressTimer();
    this.activeTouchId = e.pointerId;
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.longPressTriggered = false;
    this.touchTarget = hit;

    if (hit.kind === 'smiley') {
      this.smileyPressed = true;
      this.pressedCell = null;
      this.scheduleRender();
      return;
    }

    if (hit.kind === 'cell') {
      this.smileyPressed = false;
      this.pressedCell = { row: hit.row, col: hit.col };
      this.scheduleRender();

      const cell = this.engine.getCell(hit.row, hit.col);
      if (this.touchMode === 'dig' && cell && !cell.revealed) {
        const targetRow = hit.row;
        const targetCol = hit.col;
        this.longPressTimer = window.setTimeout(() => {
          this.longPressTimer = null;
          if (this.activeTouchId === null || this.destroyed) {
            return;
          }
          this.longPressTriggered = true;
          this.pressedCell = null;
          if (this.engine.toggleMark(targetRow, targetCol)) {
            this.emitHud();
          }
          this.scheduleRender();
        }, TOUCH_LONG_PRESS_MS);
      }
    }
  }

  private onTouchUp(e: PointerEvent, hit: MinesweeperHitTarget): void {
    if (e.pointerId !== this.activeTouchId) {
      return;
    }
    this.clearLongPressTimer();
    const target = this.touchTarget;
    this.activeTouchId = null;
    this.touchTarget = { kind: 'none' };
    this.smileyPressed = false;
    this.pressedCell = null;

    if (this.longPressTriggered) {
      this.longPressTriggered = false;
      this.scheduleRender();
      return;
    }

    if (target.kind === 'smiley') {
      if (hit.kind === 'smiley') {
        this.newGame();
      } else {
        this.scheduleRender();
      }
      return;
    }

    if (target.kind === 'cell') {
      const cell = this.engine.getCell(target.row, target.col);
      if (cell?.revealed) {
        this.applyRevealResult(this.engine.chord(target.row, target.col));
      } else if (this.touchMode === 'flag') {
        if (this.engine.toggleMark(target.row, target.col)) {
          this.emitHud();
        }
        this.scheduleRender();
      } else {
        this.applyRevealResult(this.engine.reveal(target.row, target.col));
      }
    } else {
      this.scheduleRender();
    }
  }

  private attachEvents(): void {
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  private detachEvents(): void {
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    window.removeEventListener('blur', this.handleWindowBlur);
  }
}
