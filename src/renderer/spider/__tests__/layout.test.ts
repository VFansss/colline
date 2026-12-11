import { describe, expect, it } from 'vitest';
import { SpiderEngine, createSpiderDeck } from '../../../core/spider';
import type { Rank, SpiderTableauCard } from '../../../core/spider';
import {
  SCORE_BOX_H,
  SCORE_BOX_W,
  SPIDER_CARD_H,
  SPIDER_CARD_W,
  SPIDER_TOP_Y,
  computeSpiderColX,
  computeSpiderGap,
  computeSpiderLayout,
  findBestSpiderDropTarget,
  hitTestSpiderTable,
} from '../layout';

describe('Spider Table Layout', () => {
  it('matches observed 10-column X positions at 1920, 1424, and 784 widths', () => {
    expect(computeSpiderGap(1920)).toBe(110);
    expect(
      Array.from({ length: 10 }, (_, c) => computeSpiderColX(c, 110)),
    ).toEqual([110, 291, 472, 653, 834, 1015, 1196, 1377, 1558, 1739]);

    expect(computeSpiderGap(1424)).toBe(64);
    expect(
      Array.from({ length: 10 }, (_, c) => computeSpiderColX(c, 64)),
    ).toEqual([64, 199, 334, 469, 604, 739, 874, 1009, 1144, 1279]);

    expect(computeSpiderGap(784)).toBe(6);
    expect(
      Array.from({ length: 10 }, (_, c) => computeSpiderColX(c, 6)),
    ).toEqual([6, 83, 160, 237, 314, 391, 468, 545, 622, 699]);
  });

  it('keeps scoreBox, 5 stock piles, and 8 completed piles cleanly separated at 784x520', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 10);
    const pool = createSpiderDeck(1);
    const completedRuns = Array.from({ length: 8 }, () => ({
      suit: 3 as const,
      cards: Array.from({ length: 13 }, (_, k) => {
        const r = (13 - k) as Rank;
        const idx = pool.findIndex((c) => c.rank === r);
        return pool.splice(idx, 1)[0]!;
      }),
    }));
    // Build synthetic 8-completed state check via layout on partial state
    const baseState = engine.getState();
    const layout = computeSpiderLayout(784, 520, {
      ...baseState,
      completedRuns,
    });

    expect(layout.scoreBox).toEqual({
      x: Math.floor((784 - SCORE_BOX_W) / 2),
      y: 520 - SPIDER_CARD_H - 10,
      w: SCORE_BOX_W,
      h: SCORE_BOX_H,
    });
    expect(layout.stock.dealsRemaining).toBe(5);
    expect(layout.stock.piles).toHaveLength(5);

    const leftmostStock = layout.stock.piles[4]!;
    expect(leftmostStock.x).toBeGreaterThan(
      layout.scoreBox.x + layout.scoreBox.w,
    );

    const rightmostCompleted = layout.completed.piles[7]!;
    expect(rightmostCompleted.x + SPIDER_CARD_W).toBeLessThan(
      layout.scoreBox.x,
    );
  });

  it('compresses long columns vertically so cards never overlap bottom row', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 12);
    const state = engine.getState();
    const pool = createSpiderDeck(1);
    const longCol: SpiderTableauCard[] = [];
    for (let i = 0; i < 6; i++) {
      longCol.push({ card: pool[i]!, faceUp: false });
    }
    for (let i = 6; i < 28; i++) {
      longCol.push({ card: pool[i]!, faceUp: true });
    }
    const longState = {
      ...state,
      tableau: state.tableau.map((col, idx) => (idx === 0 ? longCol : col)),
    };

    const layout = computeSpiderLayout(800, 540, longState);
    const col0 = layout.tableau[0]!;
    expect(col0.cards).toHaveLength(28);
    expect(col0.cards[0]!.rect.y).toBe(SPIDER_TOP_Y);
    const lastCard = col0.cards[27]!;
    expect(lastCard.rect.y + SPIDER_CARD_H).toBeLessThanOrEqual(
      layout.bottomY - 12,
    );
  });

  it('hit-tests stock and front-most tableau cards and selects max-overlap drop target', () => {
    const engine = new SpiderEngine({ difficulty: 1 }, 77);
    const state = engine.getState();
    const layout = computeSpiderLayout(800, 540, state);

    const stockHit = hitTestSpiderTable(
      layout,
      state,
      layout.stock.piles[4]!.x + 5,
      layout.bottomY + 10,
    );
    expect(stockHit?.zone).toBe('stock');

    const topCardCol0 = layout.tableau[0]!.cards[5]!;
    const cardHit = hitTestSpiderTable(
      layout,
      state,
      topCardCol0.rect.x + 10,
      topCardCol0.rect.y + 10,
    );
    expect(cardHit).toMatchObject({
      zone: 'tableau',
      col: 0,
      cardIndex: 5,
      faceUp: true,
      isTop: true,
      movable: true,
    });

    const faceDownCard = layout.tableau[0]!.cards[0]!;
    const downHit = hitTestSpiderTable(
      layout,
      state,
      faceDownCard.rect.x + 10,
      faceDownCard.rect.y + 2,
    );
    expect(downHit).toMatchObject({
      zone: 'tableau',
      col: 0,
      cardIndex: 0,
      faceUp: false,
      movable: false,
    });

    const targetRect = layout.tableau[3]!.dropRect;
    const match = findBestSpiderDropTarget(
      layout,
      {
        x: targetRect.x + 4,
        y: targetRect.y + 4,
        w: SPIDER_CARD_W,
        h: SPIDER_CARD_H,
      },
      0,
      (toCol) => toCol === 3 || toCol === 4,
    );
    expect(match?.toCol).toBe(3);
  });
});
