import { shuffleDeck } from './prng';
import {
  canPlaceOnFoundation,
  canPlaceOnTableau,
  canRecycleStock,
  findTargetFoundation,
  isValidTableauRun,
} from './rules';
import {
  calculateWinBonus,
  clampScore,
  flipScoreDelta,
  initialDealScore,
  moveScoreDelta,
  recycleScoreDelta,
  timePenaltyDelta,
} from './scoring';
import type {
  Card,
  GameState,
  HudSnapshot,
  PileLocation,
  SolitaireOptions,
  TableauCard,
} from './types';

export const DEFAULT_OPTIONS: Readonly<SolitaireOptions> = {
  drawMode: 3,
  scoringMode: 'standard',
  timed: true,
  statusBar: true,
  outlineDragging: false,
  cumulativeScore: false,
};

interface UndoSnapshot {
  stock: Card[];
  waste: Card[];
  wasteVisibleCount: number;
  stockPasses: number;
  foundations: [Card[], Card[], Card[], Card[]];
  tableau: [
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
  ];
  score: number;
  timePenaltySinceSnapshot: number;
  moves: number;
}

function cloneFoundations(
  src: readonly [Card[], Card[], Card[], Card[]],
): [Card[], Card[], Card[], Card[]] {
  return [
    src[0].slice(),
    src[1].slice(),
    src[2].slice(),
    src[3].slice(),
  ];
}

function cloneTableau(
  src: readonly [
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
  ],
): [
  TableauCard[],
  TableauCard[],
  TableauCard[],
  TableauCard[],
  TableauCard[],
  TableauCard[],
  TableauCard[],
] {
  return [
    src[0].map((c) => ({ ...c })),
    src[1].map((c) => ({ ...c })),
    src[2].map((c) => ({ ...c })),
    src[3].map((c) => ({ ...c })),
    src[4].map((c) => ({ ...c })),
    src[5].map((c) => ({ ...c })),
    src[6].map((c) => ({ ...c })),
  ];
}

function sameLocation(a: PileLocation, b: PileLocation): boolean {
  if (a.zone !== b.zone) {
    return false;
  }
  if (a.zone === 'foundation' && b.zone === 'foundation') {
    return a.index === b.index;
  }
  if (a.zone === 'tableau' && b.zone === 'tableau') {
    return a.index === b.index;
  }
  return true;
}

export class SolitaireEngine {
  private seed = 1;
  private nextAutoSeed = 1;
  private options: SolitaireOptions;
  private stock: Card[] = [];
  private waste: Card[] = [];
  private wasteVisibleCount = 0;
  private stockPasses = 1;
  private foundations: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  private tableau: [
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
    TableauCard[],
  ] = [[], [], [], [], [], [], []];
  private score = 0;
  private timeSeconds = 0;
  private started = false;
  private won = false;
  private moves = 0;
  private undoSnapshot: UndoSnapshot | null = null;
  private currentDealWasVegas = false;

  constructor(
    initialOptions: Partial<SolitaireOptions> = {},
    initialSeed = 1,
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...initialOptions };
    this.nextAutoSeed = (initialSeed | 0) >>> 0 || 1;
    this.deal(this.nextAutoSeed);
  }

  deal(explicitSeed?: number): void {
    const chosenSeed =
      explicitSeed !== undefined
        ? (explicitSeed | 0) >>> 0
        : this.advanceSeed();
    this.seed = chosenSeed;
    this.nextAutoSeed = ((chosenSeed + 1) | 0) >>> 0 || 1;

    const deck = shuffleDeck(chosenSeed);
    this.foundations = [[], [], [], []];
    this.tableau = [[], [], [], [], [], [], []];
    let cursor = 0;
    for (let col = 0; col < 7; col++) {
      const column = this.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6];
      for (let row = 0; row <= col; row++) {
        column.push({
          card: deck[cursor++]!,
          faceUp: row === col,
        });
      }
    }
    this.stock = deck.slice(cursor);
    this.waste = [];
    this.wasteVisibleCount = 0;
    this.stockPasses = 1;
    this.score = initialDealScore(
      this.options,
      this.score,
      this.currentDealWasVegas,
    );
    this.currentDealWasVegas = this.options.scoringMode === 'vegas';
    this.timeSeconds = 0;
    this.started = false;
    this.won = false;
    this.moves = 0;
    this.undoSnapshot = null;
  }

  applyOptions(next: SolitaireOptions): { redealt: boolean } {
    const needsRedeal =
      next.drawMode !== this.options.drawMode ||
      next.scoringMode !== this.options.scoringMode ||
      next.timed !== this.options.timed;
    const prevWasVegas = this.options.scoringMode === 'vegas';
    this.options = { ...next };
    if (needsRedeal) {
      // Changing scoringMode resets Vegas cumulative chain; changing draw/timed keeps current Vegas flag.
      this.currentDealWasVegas =
        prevWasVegas && next.scoringMode === 'vegas';
      this.deal();
      return { redealt: true };
    }
    return { redealt: false };
  }

  clickStock(): boolean {
    if (this.won) {
      return false;
    }
    if (this.stock.length > 0) {
      this.saveUndo();
      this.started = true;
      const count =
        this.options.drawMode === 1 ? 1 : Math.min(3, this.stock.length);
      for (let i = 0; i < count; i++) {
        this.waste.push(this.stock.pop()!);
      }
      this.wasteVisibleCount = this.options.drawMode === 1 ? 1 : count;
      this.moves += 1;
      return true;
    }

    if (
      this.waste.length === 0 ||
      !canRecycleStock(
        this.options.drawMode,
        this.options.scoringMode,
        this.stockPasses,
      )
    ) {
      return false;
    }

    this.saveUndo();
    this.started = true;
    while (this.waste.length > 0) {
      this.stock.push(this.waste.pop()!);
    }
    this.wasteVisibleCount = 0;
    this.stockPasses += 1;
    const delta = recycleScoreDelta(
      this.options.drawMode,
      this.options.scoringMode,
      this.stockPasses,
    );
    this.score = clampScore(this.score + delta, this.options.scoringMode);
    this.moves += 1;
    return true;
  }

  flipTableauTop(col: 0 | 1 | 2 | 3 | 4 | 5 | 6): boolean {
    if (this.won) {
      return false;
    }
    const pile = this.tableau[col];
    if (pile.length === 0) {
      return false;
    }
    const top = pile[pile.length - 1]!;
    if (top.faceUp) {
      return false;
    }
    this.started = true;
    top.faceUp = true;
    this.score = clampScore(
      this.score + flipScoreDelta(this.options.scoringMode),
      this.options.scoringMode,
    );
    this.moves += 1;
    // Flipping a hidden card reveals new information and clears undo history.
    this.undoSnapshot = null;
    return true;
  }

  moveCards(
    from: PileLocation,
    to: PileLocation,
    cardIndex?: number,
  ): boolean {
    if (this.won || sameLocation(from, to)) {
      return false;
    }
    if (!this.canMoveCards(from, to, cardIndex)) {
      return false;
    }

    this.saveUndo();
    this.started = true;
    this.executeMoveUnchecked(from, to, cardIndex);
    this.moves += 1;
    this.checkWin();
    return true;
  }

  canMoveCards(
    from: PileLocation,
    to: PileLocation,
    cardIndex?: number,
  ): boolean {
    if (this.won || sameLocation(from, to)) {
      return false;
    }
    const moving = this.peekMovingCards(from, cardIndex);
    if (!moving || moving.length === 0) {
      return false;
    }
    if (to.zone === 'foundation') {
      if (moving.length !== 1) {
        return false;
      }
      return canPlaceOnFoundation(moving[0]!, this.foundations[to.index]);
    }
    if (to.zone === 'tableau') {
      return canPlaceOnTableau(moving[0]!, this.tableau[to.index]);
    }
    return false;
  }

  autoMoveToFoundation(from: PileLocation): boolean {
    if (this.won) {
      return false;
    }
    let candidate: Card | undefined;
    let cardIndex: number | undefined;
    if (from.zone === 'waste' && this.waste.length > 0) {
      candidate = this.waste[this.waste.length - 1];
    } else if (from.zone === 'tableau') {
      const pile = this.tableau[from.index];
      if (pile.length > 0 && pile[pile.length - 1]!.faceUp) {
        candidate = pile[pile.length - 1]!.card;
        cardIndex = pile.length - 1;
      }
    }
    if (!candidate) {
      return false;
    }
    const target = findTargetFoundation(candidate, this.foundations);
    if (target === -1) {
      return false;
    }
    return this.moveCards(
      from,
      { zone: 'foundation', index: target },
      cardIndex,
    );
  }

  sweepToFoundations(): number {
    if (this.won) {
      return 0;
    }
    const preSnapshot = this.captureSnapshot();
    let movedCount = 0;

    let progress = true;
    while (progress && !this.won) {
      progress = false;
      if (this.waste.length > 0) {
        const card = this.waste[this.waste.length - 1]!;
        const fIdx = findTargetFoundation(card, this.foundations);
        if (fIdx !== -1) {
          this.executeMoveUnchecked(
            { zone: 'waste' },
            { zone: 'foundation', index: fIdx },
          );
          movedCount += 1;
          progress = true;
          continue;
        }
      }

      for (let col = 0; col < 7; col++) {
        const pile = this.tableau[col as 0 | 1 | 2 | 3 | 4 | 5 | 6];
        if (pile.length === 0) {
          continue;
        }
        const top = pile[pile.length - 1]!;
        if (!top.faceUp) {
          continue;
        }
        const fIdx = findTargetFoundation(top.card, this.foundations);
        if (fIdx !== -1) {
          this.executeMoveUnchecked(
            { zone: 'tableau', index: col as 0 | 1 | 2 | 3 | 4 | 5 | 6 },
            { zone: 'foundation', index: fIdx },
            pile.length - 1,
          );
          movedCount += 1;
          progress = true;
          break;
        }
      }
    }

    if (movedCount === 0) {
      return 0;
    }

    this.undoSnapshot = preSnapshot;
    this.started = true;
    this.moves += movedCount;
    this.checkWin();
    return movedCount;
  }

  undo(): boolean {
    if (this.won || !this.undoSnapshot) {
      return false;
    }
    const snap = this.undoSnapshot;
    this.stock = snap.stock.slice();
    this.waste = snap.waste.slice();
    this.wasteVisibleCount = snap.wasteVisibleCount;
    this.stockPasses = snap.stockPasses;
    this.foundations = cloneFoundations(snap.foundations);
    this.tableau = cloneTableau(snap.tableau);
    this.score = clampScore(
      snap.score - snap.timePenaltySinceSnapshot,
      this.options.scoringMode,
    );
    this.moves = snap.moves;
    this.undoSnapshot = null;
    return true;
  }

  tickSecond(): boolean {
    if (!this.started || this.won) {
      return false;
    }
    this.timeSeconds += 1;
    const penalty = timePenaltyDelta(
      this.options.scoringMode,
      this.options.timed,
      this.timeSeconds,
    );
    if (penalty !== 0) {
      this.score = clampScore(this.score + penalty, this.options.scoringMode);
      if (this.undoSnapshot) {
        this.undoSnapshot.timePenaltySinceSnapshot += Math.abs(penalty);
      }
    }
    return true;
  }

  getState(): GameState {
    return {
      seed: this.seed,
      options: { ...this.options },
      stock: this.stock.slice(),
      waste: this.waste.slice(),
      wasteVisibleCount: this.wasteVisibleCount,
      stockPasses: this.stockPasses,
      foundations: cloneFoundations(this.foundations),
      tableau: cloneTableau(this.tableau),
      score: this.score,
      timeSeconds: this.timeSeconds,
      started: this.started,
      won: this.won,
      canUndo: this.undoSnapshot !== null && !this.won,
      moves: this.moves,
    };
  }

  getHudSnapshot(): HudSnapshot {
    return {
      score: this.score,
      timeSeconds: this.timeSeconds,
      scoringMode: this.options.scoringMode,
      timed: this.options.timed,
      statusBar: this.options.statusBar,
      outlineDragging: this.options.outlineDragging,
      drawMode: this.options.drawMode,
      cumulativeScore: this.options.cumulativeScore,
      started: this.started,
      won: this.won,
      canUndo: this.undoSnapshot !== null && !this.won,
    };
  }

  private advanceSeed(): number {
    this.nextAutoSeed = (Math.imul(this.nextAutoSeed, 1664525) + 1013904223) >>> 0;
    return this.nextAutoSeed;
  }

  private captureSnapshot(): UndoSnapshot {
    return {
      stock: this.stock.slice(),
      waste: this.waste.slice(),
      wasteVisibleCount: this.wasteVisibleCount,
      stockPasses: this.stockPasses,
      foundations: cloneFoundations(this.foundations),
      tableau: cloneTableau(this.tableau),
      score: this.score,
      timePenaltySinceSnapshot: 0,
      moves: this.moves,
    };
  }

  private saveUndo(): void {
    this.undoSnapshot = this.captureSnapshot();
  }

  private peekMovingCards(
    from: PileLocation,
    cardIndex?: number,
  ): Card[] | null {
    if (from.zone === 'waste') {
      if (this.waste.length === 0) {
        return null;
      }
      if (cardIndex !== undefined && cardIndex !== this.waste.length - 1) {
        return null;
      }
      return [this.waste[this.waste.length - 1]!];
    }
    if (from.zone === 'foundation') {
      const pile = this.foundations[from.index];
      if (pile.length === 0) {
        return null;
      }
      if (cardIndex !== undefined && cardIndex !== pile.length - 1) {
        return null;
      }
      return [pile[pile.length - 1]!];
    }
    if (from.zone === 'tableau') {
      const pile = this.tableau[from.index];
      if (pile.length === 0) {
        return null;
      }
      const idx = cardIndex ?? pile.length - 1;
      if (idx < 0 || idx >= pile.length) {
        return null;
      }
      const slice = pile.slice(idx);
      if (!isValidTableauRun(slice)) {
        return null;
      }
      return slice.map((c) => c.card);
    }
    return null;
  }

  private executeMoveUnchecked(
    from: PileLocation,
    to: PileLocation,
    cardIndex?: number,
  ): void {
    let moved: Card[] = [];
    if (from.zone === 'waste') {
      moved = [this.waste.pop()!];
      if (this.waste.length === 0) {
        this.wasteVisibleCount = 0;
      } else if (this.options.drawMode === 1) {
        this.wasteVisibleCount = 1;
      } else {
        this.wasteVisibleCount = Math.max(
          1,
          Math.min(this.waste.length, this.wasteVisibleCount - 1),
        );
      }
    } else if (from.zone === 'foundation') {
      moved = [this.foundations[from.index].pop()!];
    } else if (from.zone === 'tableau') {
      const pile = this.tableau[from.index];
      const idx = cardIndex ?? pile.length - 1;
      moved = pile.splice(idx).map((c) => c.card);
    }

    if (to.zone === 'foundation') {
      this.foundations[to.index].push(moved[0]!);
    } else if (to.zone === 'tableau') {
      const pile = this.tableau[to.index];
      for (const card of moved) {
        pile.push({ card, faceUp: true });
      }
    }

    const delta = moveScoreDelta(from.zone, to.zone, this.options.scoringMode);
    this.score = clampScore(this.score + delta, this.options.scoringMode);
  }

  private checkWin(): void {
    if (this.foundations.every((f) => f.length === 13)) {
      this.won = true;
      this.undoSnapshot = null;
      const bonus = calculateWinBonus(
        this.options.scoringMode,
        this.options.timed,
        this.timeSeconds,
      );
      this.score = clampScore(this.score + bonus, this.options.scoringMode);
    }
  }
}
