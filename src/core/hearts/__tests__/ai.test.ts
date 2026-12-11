import { describe, expect, it } from 'vitest';
import {
  HeartsEngine,
  QUEEN_OF_SPADES_ID,
  chooseAiCard,
  choosePassCards,
  makeCard,
  validatePlay,
  type PlayedCard,
} from '../index';

describe('Hearts AI', () => {
  it('always selects 3 distinct valid cards from hand when passing', () => {
    const hand = [
      makeCard(0, 2),
      makeCard(0, 9),
      makeCard(1, 5),
      makeCard(1, 13),
      makeCard(3, 4),
      makeCard(3, 12), // Q♠
      makeCard(3, 1), // A♠
      makeCard(2, 3),
      makeCard(2, 8),
      makeCard(2, 12),
      makeCard(2, 13),
      makeCard(2, 1),
      makeCard(0, 11),
    ];

    const pickedA = choosePassCards(hand, 'left');
    const pickedB = choosePassCards(hand, 'left');
    expect(pickedA).toEqual(pickedB);
    expect(pickedA).toHaveLength(3);
    expect(new Set(pickedA).size).toBe(3);

    const handIds = new Set(hand.map((c) => c.id));
    for (const id of pickedA) {
      expect(handIds.has(id)).toBe(true);
    }
    // High Spade danger (Q♠ and A♠) should be passed on an unprotected Spade holding
    expect(pickedA).toContain(QUEEN_OF_SPADES_ID);
    expect(pickedA).toContain(makeCard(3, 1).id);
  });

  it('dumps Q♠ immediately when void or underneath A♠ / K♠', () => {
    const voidHand = [makeCard(1, 3), makeCard(2, 9), makeCard(3, 12)];
    const clubTrick: PlayedCard[] = [
      { seat: 1, card: makeCard(0, 7) },
      { seat: 2, card: makeCard(0, 11) },
    ];
    expect(
      chooseAiCard({
        seat: 3,
        hand: voidHand,
        trick: clubTrick,
        trickIndex: 2,
        heartsBroken: false,
        handPoints: [0, 0, 0, 0],
        playedCardIds: new Set(),
      }),
    ).toBe(QUEEN_OF_SPADES_ID);

    const spadeHand = [makeCard(3, 4), makeCard(3, 12)];
    const aceSpadeTrick: PlayedCard[] = [{ seat: 2, card: makeCard(3, 1) }];
    expect(
      chooseAiCard({
        seat: 3,
        hand: spadeHand,
        trick: aceSpadeTrick,
        trickIndex: 3,
        heartsBroken: true,
        handPoints: [0, 0, 0, 0],
        playedCardIds: new Set(),
      }),
    ).toBe(QUEEN_OF_SPADES_ID);
  });

  it('ducks below current winner on a trick containing penalty points', () => {
    const hand = [makeCard(1, 3), makeCard(1, 9), makeCard(1, 1)];
    const trick: PlayedCard[] = [
      { seat: 0, card: makeCard(1, 11) },
      { seat: 1, card: makeCard(2, 10) }, // +1 pt sloughed
    ];
    const choice = chooseAiCard({
      seat: 2,
      hand,
      trick,
      trickIndex: 5,
      heartsBroken: true,
      handPoints: [0, 0, 0, 0],
      playedCardIds: new Set(),
    });
    expect(choice).toBe(makeCard(1, 9).id);
  });

  it('never picks an illegal move across 20 full deterministic hands', () => {
    for (let s = 1; s <= 20; s++) {
      const engine = new HeartsEngine(0x1000 + s * 7919);
      const state = engine.getState();
      if (state.phase === 'passing') {
        const pick = choosePassCards(state.hands[0], state.passDirection);
        for (const id of pick) {
          expect(engine.togglePassCard(id)).toBe(true);
        }
        expect(engine.confirmPass()).toBe(true);
        expect(engine.acceptReceivedCards()).toBe(true);
      }

      let safety = 0;
      while (safety < 200) {
        safety++;
        const cur = engine.getState();
        if (cur.phase === 'hand_over' || cur.phase === 'game_over') {
          break;
        }
        if (cur.phase === 'trick_complete') {
          engine.collectTrick();
          continue;
        }
        if (cur.turnSeat === 0) {
          const playedIds = new Set<number>();
          for (const recCard of cur.currentTrick) playedIds.add(recCard.card.id);
          const id = chooseAiCard({
            seat: 0,
            hand: cur.hands[0],
            trick: cur.currentTrick,
            trickIndex: cur.trickIndex,
            heartsBroken: cur.heartsBroken,
            handPoints: cur.handPoints,
            playedCardIds: playedIds,
          });
          const check = validatePlay(
            cur.hands[0],
            id,
            cur.currentTrick,
            cur.trickIndex,
            cur.heartsBroken,
          );
          expect(check.ok).toBe(true);
          expect(engine.playCard(0, id).ok).toBe(true);
        } else {
          const res = engine.stepAiTurn();
          expect(res?.ok).toBe(true);
        }
      }
      const end = engine.getState();
      expect(end.phase === 'hand_over' || end.phase === 'game_over').toBe(true);
      const handSum =
        end.handPoints[0] +
        end.handPoints[1] +
        end.handPoints[2] +
        end.handPoints[3];
      expect(handSum).toBe(26);
    }
  });
});
