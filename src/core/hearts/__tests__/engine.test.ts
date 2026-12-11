import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_NAMES,
  DEFAULT_HEARTS_BACK_ID,
  DEFAULT_HEARTS_SETTINGS,
  DEFAULT_TARGET_SCORE,
  HeartsEngine,
  TWO_OF_CLUBS_ID,
  chooseAiCard,
  choosePassCards,
  sanitizeHeartsSettings,
} from '../index';

function playFullHandWithSmartSouth(engine: HeartsEngine): void {
  const start = engine.getState();
  if (start.phase === 'passing') {
    const passIds = choosePassCards(start.hands[0], start.passDirection);
    for (const id of passIds) {
      expect(engine.togglePassCard(id)).toBe(true);
    }
    expect(engine.confirmPass()).toBe(true);
    expect(engine.getState().phase).toBe('pass_review');
    expect(engine.getState().receivedCardIds).toHaveLength(3);
    expect(engine.acceptReceivedCards()).toBe(true);
  }

  let guard = 0;
  while (guard < 200) {
    guard++;
    const st = engine.getState();
    if (st.phase === 'hand_over' || st.phase === 'game_over') {
      break;
    }
    if (st.phase === 'trick_complete') {
      engine.collectTrick();
      continue;
    }
    if (st.turnSeat === 0) {
      const legalIds = engine.getLegalCardIdsForSeat(0);
      expect(legalIds.length).toBeGreaterThan(0);
      const id = chooseAiCard({
        seat: 0,
        hand: st.hands[0],
        trick: st.currentTrick,
        trickIndex: st.trickIndex,
        heartsBroken: st.heartsBroken,
        handPoints: st.handPoints,
        playedCardIds: new Set(),
      });
      const res = engine.playCard(0, id);
      expect(res.ok).toBe(true);
    } else {
      const res = engine.stepAiTurn();
      expect(res?.ok).toBe(true);
    }
  }
}

describe('HeartsEngine lifecycle & settings', () => {
  it('deals 13 unique cards per seat and preserves all 52 cards across passing', () => {
    const engine = new HeartsEngine(0xabcdef01);
    const initial = engine.getState();

    expect(initial.handNumber).toBe(1);
    expect(initial.passDirection).toBe('left');
    expect(initial.phase).toBe('passing');
    expect(initial.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(initial.aiPassIds[1]).toHaveLength(3);
    expect(initial.aiPassIds[2]).toHaveLength(3);
    expect(initial.aiPassIds[3]).toHaveLength(3);

    // Selecting 3 cards toggles cleanly and refuses a 4th
    const southCards = initial.hands[0];
    expect(engine.togglePassCard(southCards[0]!.id)).toBe(true);
    expect(engine.togglePassCard(southCards[1]!.id)).toBe(true);
    expect(engine.togglePassCard(southCards[2]!.id)).toBe(true);
    expect(engine.togglePassCard(southCards[3]!.id)).toBe(false);
    expect(engine.togglePassCard(southCards[1]!.id)).toBe(true);
    expect(engine.togglePassCard(southCards[4]!.id)).toBe(true);

    expect(engine.confirmPass()).toBe(true);
    const review = engine.getState();
    expect(review.phase).toBe('pass_review');
    expect(review.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(review.receivedCardIds).toHaveLength(3);

    const allIds = new Set(review.hands.flat().map((c) => c.id));
    expect(allIds.size).toBe(52);
    expect(review.hands[review.turnSeat].some((c) => c.id === TWO_OF_CLUBS_ID)).toBe(
      true,
    );
  });

  it('cycles through Left, Right, Across, Hold and reaches game_over at target score', () => {
    const engine = new HeartsEngine(0x24681357, 100);
    const seenDirections: string[] = [];

    let handsPlayed = 0;
    while (handsPlayed < 20) {
      const st = engine.getState();
      seenDirections.push(st.passDirection);
      if (st.handNumber === 4) {
        expect(st.passDirection).toBe('hold');
        expect(st.phase).toBe('playing');
      }
      playFullHandWithSmartSouth(engine);
      handsPlayed++;

      const after = engine.getState();
      expect(after.scoreHistory).toHaveLength(handsPlayed);
      if (after.phase === 'game_over') {
        expect(after.totalScores.some((s) => s >= 100)).toBe(true);
        expect(after.winners.length).toBeGreaterThanOrEqual(1);
        const minTotal = Math.min(...after.totalScores);
        for (const w of after.winners) {
          expect(after.totalScores[w]).toBe(minTotal);
        }
        break;
      }
      expect(after.phase).toBe('hand_over');
      expect(engine.dealNextHand()).toBe(true);
    }

    expect(seenDirections.slice(0, 4)).toEqual(['left', 'right', 'across', 'hold']);
    expect(engine.getState().phase).toBe('game_over');
  });

  it('replays deterministically for identical initial game seed', () => {
    const a = new HeartsEngine(0x77777777, 100);
    const b = new HeartsEngine(0x77777777, 100);
    playFullHandWithSmartSouth(a);
    playFullHandWithSmartSouth(b);
    expect(a.getState().scoreHistory).toEqual(b.getState().scoreHistory);
    expect(a.getState().totalScores).toEqual(b.getState().totalScores);
  });

  it('sanitizes valid, partial, and corrupt HeartsSettings payloads safely', () => {
    expect(sanitizeHeartsSettings(undefined)).toEqual(DEFAULT_HEARTS_SETTINGS);
    expect(sanitizeHeartsSettings('corrupt')).toEqual(DEFAULT_HEARTS_SETTINGS);
    expect(
      sanitizeHeartsSettings({
        speed: 'turbo',
        sound: 'yes',
        targetScore: 5,
        playerName: '   ',
        aiNames: ['   ', 'Valerio', 42],
        backId: 999,
      }),
    ).toEqual({
      version: 1,
      speed: 'normal',
      sound: true,
      targetScore: DEFAULT_TARGET_SCORE,
      playerName: '',
      aiNames: [DEFAULT_AI_NAMES[0], 'Valerio', DEFAULT_AI_NAMES[2]],
      backId: DEFAULT_HEARTS_BACK_ID,
    });

    expect(
      sanitizeHeartsSettings({
        speed: 'fast',
        sound: false,
        targetScore: 100,
        playerName: '  Alex  ',
        aiNames: ['Ada', 'Luca', 'Nora'],
        backId: 60,
      }),
    ).toEqual({
      version: 1,
      speed: 'fast',
      sound: false,
      targetScore: 100,
      playerName: 'Alex',
      aiNames: ['Ada', 'Luca', 'Nora'],
      backId: 60,
    });
  });
});
