import { clampGameNumber, dealGame } from './prng';
import {
  canPlaceOnHomeCell,
  canStackOnCascade,
  computeMaxSupermove,
  countEmptyCascades,
  countEmptyFreeCells,
  findHomeCellTarget,
  getMovableRunStart,
  hasAnyLegalMove,
  isSafeAutoMove,
  isValidCascadeSequence,
} from './rules';
import { DEFAULT_FREECELL_OPTIONS } from './settings';
import type {
  AutoMoveStep,
  Card,
  CascadeIndex,
  ClickMoveResolution,
  FreeCellIndex,
  FreecellOptions,
  GameState,
  HomeCellIndex,
  HudSnapshot,
  MoveResult,
  PileLocation,
} from './types';

interface UndoSnapshot {
  readonly freeCells: [Card | null, Card | null, Card | null, Card | null];
  readonly homeCells: [Card[], Card[], Card[], Card[]];
  readonly cascades: [
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
  ];
  readonly moves: number;
  readonly started: boolean;
}

export class FreecellEngine {
  private gameNumber = 1;
  private options: FreecellOptions;
  private freeCells: [Card | null, Card | null, Card | null, Card | null] = [
    null,
    null,
    null,
    null,
  ];
  private homeCells: [Card[], Card[], Card[], Card[]] = [[], [], [], []];
  private cascades: [
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
    Card[],
  ] = [[], [], [], [], [], [], [], []];
  private moves = 0;
  private started = false;
  private undoStack: UndoSnapshot[] = [];

  constructor(
    initialOptions: Partial<FreecellOptions> = {},
    initialGameNumber = 1,
  ) {
    this.options = { ...DEFAULT_FREECELL_OPTIONS, ...initialOptions };
    this.newGame(initialGameNumber);
  }

  newGame(gameNumber: number): void {
    this.gameNumber = clampGameNumber(gameNumber);
    this.freeCells = [null, null, null, null];
    this.homeCells = [[], [], [], []];
    this.cascades = dealGame(this.gameNumber);
    this.moves = 0;
    this.started = false;
    this.undoStack = [];
  }

  restartGame(): void {
    this.newGame(this.gameNumber);
  }

  setOptions(next: Partial<FreecellOptions>): void {
    this.options = { ...this.options, ...next };
  }

  canMove(from: PileLocation, to: PileLocation, count = 1): MoveResult {
    if (from.zone === 'homecell') {
      return { ok: false, reason: 'home_locked' };
    }

    if (from.zone === to.zone && from.index === to.index) {
      return { ok: false, reason: 'illegal_move' };
    }

    let moving: Card[];
    if (from.zone === 'freecell') {
      const card = this.freeCells[from.index];
      if (!card) {
        return { ok: false, reason: 'empty_source' };
      }
      if (count !== 1) {
        return { ok: false, reason: 'illegal_move' };
      }
      moving = [card];
    } else {
      const src = this.cascades[from.index];
      if (src.length === 0) {
        return { ok: false, reason: 'empty_source' };
      }
      if (count < 1 || count > src.length) {
        return { ok: false, reason: 'illegal_move' };
      }
      moving = src.slice(src.length - count);
      if (!isValidCascadeSequence(moving)) {
        return { ok: false, reason: 'illegal_move' };
      }
    }

    if (to.zone === 'freecell') {
      if (this.freeCells[to.index] !== null) {
        return { ok: false, reason: 'freecell_occupied' };
      }
      if (moving.length !== 1) {
        return { ok: false, reason: 'illegal_move' };
      }
      return {
        ok: true,
        cards: moving,
        from,
        to,
        autoMoves: [],
      };
    }

    if (to.zone === 'homecell') {
      if (moving.length !== 1) {
        return { ok: false, reason: 'illegal_move' };
      }
      if (!canPlaceOnHomeCell(moving[0]!, this.homeCells[to.index])) {
        return { ok: false, reason: 'illegal_move' };
      }
      return {
        ok: true,
        cards: moving,
        from,
        to,
        autoMoves: [],
      };
    }

    // Target is a cascade
    const dst = this.cascades[to.index];
    if (dst.length > 0 && !canStackOnCascade(moving[0]!, dst[dst.length - 1]!)) {
      return { ok: false, reason: 'illegal_move' };
    }

    const emptyFree = countEmptyFreeCells(this.freeCells);
    const emptyCols = countEmptyCascades(this.cascades);
    const maxAllowed = computeMaxSupermove(
      emptyFree,
      emptyCols,
      dst.length === 0,
    );
    if (moving.length > maxAllowed) {
      return {
        ok: false,
        reason: 'supermove_limit',
        required: moving.length,
        maxAllowed,
      };
    }

    return {
      ok: true,
      cards: moving,
      from,
      to,
      autoMoves: [],
    };
  }

  move(from: PileLocation, to: PileLocation, count = 1): MoveResult {
    const check = this.canMove(from, to, count);
    if (!check.ok) {
      return check;
    }

    this.pushUndoSnapshot();

    let moved: Card[];
    if (from.zone === 'freecell') {
      moved = [this.freeCells[from.index]!];
      this.freeCells[from.index] = null;
    } else if (from.zone === 'cascade') {
      const src = this.cascades[from.index];
      moved = src.splice(src.length - count, count);
    } else {
      moved = [];
    }

    if (to.zone === 'freecell') {
      this.freeCells[to.index] = moved[0]!;
    } else if (to.zone === 'homecell') {
      this.homeCells[to.index].push(moved[0]!);
    } else {
      this.cascades[to.index].push(...moved);
    }

    this.moves++;
    this.started = true;

    const autoMoves = this.collectSafeAutoMoves();

    return {
      ok: true,
      cards: moved,
      from,
      to,
      autoMoves,
    };
  }

  resolveClickMove(from: PileLocation, to: PileLocation): ClickMoveResolution {
    if (
      from.zone === 'cascade' &&
      to.zone === 'cascade' &&
      from.index !== to.index
    ) {
      const src = this.cascades[from.index];
      const dst = this.cascades[to.index];
      if (src.length === 0) {
        return { ok: false, reason: 'empty_source' };
      }

      const runStart = getMovableRunStart(src);
      const runLen = src.length - runStart;

      if (dst.length > 0) {
        const targetBottom = dst[dst.length - 1]!;
        for (let i = src.length - 1; i >= runStart; i--) {
          if (canStackOnCascade(src[i]!, targetBottom)) {
            return this.move(from, to, src.length - i);
          }
        }
        return { ok: false, reason: 'illegal_move' };
      }

      const emptyFree = countEmptyFreeCells(this.freeCells);
      const emptyCols = countEmptyCascades(this.cascades);
      const maxToEmpty = computeMaxSupermove(emptyFree, emptyCols, true);
      if (runLen > 1 && maxToEmpty >= 2) {
        return {
          ok: false,
          reason: 'ambiguous_empty_column',
          fromCol: from.index,
          toCol: to.index,
          maxStackCount: Math.min(runLen, maxToEmpty),
        };
      }
      return this.move(from, to, 1);
    }

    return this.move(from, to, 1);
  }

  doubleClick(from: PileLocation): MoveResult {
    if (from.zone === 'homecell') {
      return { ok: false, reason: 'home_locked' };
    }

    if (from.zone === 'freecell') {
      const card = this.freeCells[from.index];
      if (!card) {
        return { ok: false, reason: 'empty_source' };
      }
      const homeIdx = findHomeCellTarget(card, this.homeCells);
      if (homeIdx === -1) {
        return { ok: false, reason: 'illegal_move' };
      }
      return this.move(from, { zone: 'homecell', index: homeIdx }, 1);
    }

    // Cascade source
    if (this.cascades[from.index].length === 0) {
      return { ok: false, reason: 'empty_source' };
    }
    if (!this.options.doubleClickEmptyFreeCell) {
      return { ok: false, reason: 'illegal_move' };
    }

    for (let f = 0; f < 4; f++) {
      if (this.freeCells[f] === null) {
        return this.move(
          from,
          { zone: 'freecell', index: f as FreeCellIndex },
          1,
        );
      }
    }

    return { ok: false, reason: 'no_empty_freecell' };
  }

  undo(): boolean {
    const snap = this.undoStack.pop();
    if (!snap) {
      return false;
    }
    this.freeCells = [...snap.freeCells];
    this.homeCells = [
      [...snap.homeCells[0]],
      [...snap.homeCells[1]],
      [...snap.homeCells[2]],
      [...snap.homeCells[3]],
    ];
    this.cascades = [
      [...snap.cascades[0]],
      [...snap.cascades[1]],
      [...snap.cascades[2]],
      [...snap.cascades[3]],
      [...snap.cascades[4]],
      [...snap.cascades[5]],
      [...snap.cascades[6]],
      [...snap.cascades[7]],
    ];
    this.moves = snap.moves;
    this.started = snap.started;
    return true;
  }

  getCardsLeft(): number {
    let homeCount = 0;
    for (let i = 0; i < 4; i++) {
      homeCount += this.homeCells[i]!.length;
    }
    return 52 - homeCount;
  }

  isWon(): boolean {
    return this.getCardsLeft() === 0;
  }

  getState(): GameState {
    const cardsLeft = this.getCardsLeft();
    const won = cardsLeft === 0;
    const noMoves =
      !won && !hasAnyLegalMove(this.freeCells, this.homeCells, this.cascades);

    return {
      gameNumber: this.gameNumber,
      freeCells: [
        this.freeCells[0],
        this.freeCells[1],
        this.freeCells[2],
        this.freeCells[3],
      ],
      homeCells: [
        [...this.homeCells[0]],
        [...this.homeCells[1]],
        [...this.homeCells[2]],
        [...this.homeCells[3]],
      ],
      cascades: [
        [...this.cascades[0]],
        [...this.cascades[1]],
        [...this.cascades[2]],
        [...this.cascades[3]],
        [...this.cascades[4]],
        [...this.cascades[5]],
        [...this.cascades[6]],
        [...this.cascades[7]],
      ],
      options: { ...this.options },
      cardsLeft,
      moves: this.moves,
      started: this.started,
      won,
      noMoves,
      canUndo: this.undoStack.length > 0,
    };
  }

  getHudSnapshot(): HudSnapshot {
    const cardsLeft = this.getCardsLeft();
    const won = cardsLeft === 0;
    const noMoves =
      !won && !hasAnyLegalMove(this.freeCells, this.homeCells, this.cascades);
    return {
      gameNumber: this.gameNumber,
      cardsLeft,
      moves: this.moves,
      started: this.started,
      won,
      noMoves,
      canUndo: this.undoStack.length > 0,
      options: { ...this.options },
    };
  }

  private pushUndoSnapshot(): void {
    this.undoStack.push({
      freeCells: [
        this.freeCells[0],
        this.freeCells[1],
        this.freeCells[2],
        this.freeCells[3],
      ],
      homeCells: [
        [...this.homeCells[0]],
        [...this.homeCells[1]],
        [...this.homeCells[2]],
        [...this.homeCells[3]],
      ],
      cascades: [
        [...this.cascades[0]],
        [...this.cascades[1]],
        [...this.cascades[2]],
        [...this.cascades[3]],
        [...this.cascades[4]],
        [...this.cascades[5]],
        [...this.cascades[6]],
        [...this.cascades[7]],
      ],
      moves: this.moves,
      started: this.started,
    });
  }

  private collectSafeAutoMoves(): AutoMoveStep[] {
    const steps: AutoMoveStep[] = [];
    let progress = true;
    while (progress) {
      progress = false;

      for (let f = 0; f < 4; f++) {
        const card = this.freeCells[f];
        if (!card || !isSafeAutoMove(card, this.homeCells)) {
          continue;
        }
        const homeIdx = findHomeCellTarget(card, this.homeCells);
        if (homeIdx !== -1) {
          this.freeCells[f] = null;
          this.homeCells[homeIdx].push(card);
          steps.push({
            card,
            from: { zone: 'freecell', index: f as FreeCellIndex },
            to: { zone: 'homecell', index: homeIdx as HomeCellIndex },
          });
          progress = true;
          break;
        }
      }
      if (progress) {
        continue;
      }

      for (let c = 0; c < 8; c++) {
        const col = this.cascades[c]!;
        if (col.length === 0) {
          continue;
        }
        const card = col[col.length - 1]!;
        if (!isSafeAutoMove(card, this.homeCells)) {
          continue;
        }
        const homeIdx = findHomeCellTarget(card, this.homeCells);
        if (homeIdx !== -1) {
          col.pop();
          this.homeCells[homeIdx].push(card);
          steps.push({
            card,
            from: { zone: 'cascade', index: c as CascadeIndex },
            to: { zone: 'homecell', index: homeIdx as HomeCellIndex },
          });
          progress = true;
          break;
        }
      }
    }
    return steps;
  }
}
