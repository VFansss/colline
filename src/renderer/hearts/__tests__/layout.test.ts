import { describe, expect, it } from 'vitest';
import { HeartsEngine } from '../../../core/hearts';
import { CARD_H, CARD_W } from '../../solitaire';
import {
  ACTION_BTN_H,
  ACTION_BTN_W,
  DEFAULT_TABLE_H,
  DEFAULT_TABLE_W,
  HAND_STEP,
  SELECTED_LIFT_PX,
  computeHeartsLayout,
  hitTestSouthCard,
} from '../index';

describe('Hearts Layout', () => {
  it('computes exact 530x404 desktop hand coordinates, pass dots, trick pinwheel, and button bounds', () => {
    const engine = new HeartsEngine(0x11223344);
    const state = engine.getState();

    const layout = computeHeartsLayout(DEFAULT_TABLE_W, DEFAULT_TABLE_H, {
      hands: state.hands,
      liftedCardIds: new Set([state.hands[0][0]!.id]),
      interactiveCardIds: new Set(state.hands[0].map((c) => c.id)),
      hoveredCardId: null,
      aiPassCounts: [0, 3, 3, 3],
      showAiPassDots: true,
    });

    expect(layout.isPortraitMobile).toBe(false);
    expect(layout.southCards).toHaveLength(13);
    expect(layout.westCards).toHaveLength(13);
    expect(layout.northCards).toHaveLength(13);
    expect(layout.eastCards).toHaveLength(13);

    // South hand span: x = 139..389, base y = 301, lifted card y = 281
    expect(layout.southCards[0]!.x).toBe(139);
    expect(layout.southCards[0]!.y).toBe(301 - SELECTED_LIFT_PX);
    expect(layout.southCards[12]!.x + CARD_W).toBe(390);
    expect(layout.southCards[12]!.y).toBe(301);

    // North hand: x = 139..389, y = 3, drawn right-to-left (index 0 drawn last at x=139)
    expect(layout.northCards[12]!.x).toBe(139);
    expect(layout.northCards[12]!.y).toBe(3);
    expect(layout.northCards[0]!.x).toBe(139 + 12 * HAND_STEP);

    // West & East hands + non-overlapping East label below East hand
    expect(layout.westCards[0]!.x).toBe(9);
    expect(layout.westCards[0]!.y).toBe(62);
    expect(layout.westCards[12]!.y + CARD_H - 1).toBe(337);
    expect(layout.eastCards[12]!.x).toBe(450);
    expect(layout.eastCards[12]!.y).toBe(62);
    expect(layout.labels[3].y).toBeGreaterThan(layout.eastCards[0]!.y + CARD_H);

    // Exactly 3 pass dots per AI hand
    expect(layout.westCards.filter((c) => c.dotPos !== null)).toHaveLength(3);
    expect(layout.northCards.filter((c) => c.dotPos !== null)).toHaveLength(3);
    expect(layout.eastCards.filter((c) => c.dotPos !== null)).toHaveLength(3);

    // Center trick pinwheel (South, West, North, East)
    expect(layout.trickSlots).toEqual([
      { x: 225, y: 182 },
      { x: 200, y: 147 },
      { x: 235, y: 122 },
      { x: 260, y: 157 },
    ]);

    // Pass button non-overlap with lifted South cards
    expect(layout.actionButton.w).toBe(ACTION_BTN_W);
    expect(layout.actionButton.h).toBe(ACTION_BTN_H);
    expect(layout.actionButton.y + layout.actionButton.h).toBeLessThan(
      301 - SELECTED_LIFT_PX,
    );
  });

  it('hit-tests South hand preferring rightmost overlapping card and respecting lift height', () => {
    const engine = new HeartsEngine(0x55667788);
    const state = engine.getState();
    const lifted = new Set([state.hands[0][1]!.id]);
    const layout = computeHeartsLayout(DEFAULT_TABLE_W, DEFAULT_TABLE_H, {
      hands: state.hands,
      liftedCardIds: lifted,
      interactiveCardIds: new Set(state.hands[0].map((c) => c.id)),
      hoveredCardId: null,
      showAiPassDots: false,
    });

    // Overlap zone between card 0 and card 1 -> card 1 is on top
    const hitOverlap = hitTestSouthCard(158, 340, layout);
    expect(hitOverlap?.index).toBe(1);

    // Lifted top strip of card 1 (y = 285) hits card 1 even above card 2
    const hitLifted = hitTestSouthCard(172, 285, layout);
    expect(hitLifted?.index).toBe(1);

    // Card 12 full exposed face at right edge
    const hitLast = hitTestSouthCard(380, 340, layout);
    expect(hitLast?.index).toBe(12);

    // Felt click returns null
    expect(hitTestSouthCard(20, 200, layout)).toBeNull();
  });

  it('expands South step and keeps non-overlapping bounds on portrait mobile viewports', () => {
    const engine = new HeartsEngine(0x99887766);
    const state = engine.getState();
    const layout = computeHeartsLayout(530, 960, {
      hands: state.hands,
      liftedCardIds: new Set([state.hands[0][6]!.id]),
      interactiveCardIds: new Set(state.hands[0].map((c) => c.id)),
      hoveredCardId: null,
      showAiPassDots: true,
    });

    expect(layout.isPortraitMobile).toBe(true);
    const step = layout.southCards[1]!.x - layout.southCards[0]!.x;
    expect(step).toBe(28);
    expect(layout.southCards[0]!.x).toBeGreaterThanOrEqual(8);
    expect(layout.southCards[12]!.x + CARD_W).toBeLessThanOrEqual(522);
    expect(layout.actionButton.y + layout.actionButton.h).toBeLessThan(
      layout.southCards[6]!.y,
    );
  });

  it('centers hands smoothly on maximized desktop viewports', () => {
    const engine = new HeartsEngine(0x44332211);
    const state = engine.getState();
    const layout = computeHeartsLayout(1000, 700, {
      hands: state.hands,
      liftedCardIds: new Set(),
      interactiveCardIds: new Set(),
      hoveredCardId: null,
      showAiPassDots: false,
    });

    expect(layout.isPortraitMobile).toBe(false);
    expect(layout.southCards[0]!.x).toBe(Math.floor((1000 - (12 * 15 + CARD_W)) / 2));
    expect(layout.eastCards[0]!.x).toBe(1000 - CARD_W - 9);
    expect(layout.trickSlots[0]).toEqual({ x: 460, y: 330 });
  });
});
