import { describe, expect, it } from 'vitest';
import {
  MAX_GAME_NUMBER,
  MIN_GAME_NUMBER,
  clampGameNumber,
  dealGame,
  makeCard,
  pickRandomGameNumber,
} from '../prng';
import type { Card } from '../types';

const SUIT_LETTERS = ['C', 'D', 'H', 'S'] as const;
const RANK_LABELS = [
  '',
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
] as const;

function formatCol(cards: readonly Card[]): string {
  return cards
    .map((c) => `${RANK_LABELS[c.rank]}${SUIT_LETTERS[c.suit]}`)
    .join(' ');
}

describe('FreeCell PRNG & numbered deals', () => {
  it('deals #1 identically to the classic deterministic layout', () => {
    const cols = dealGame(1);
    expect(cols.map((c) => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(cols.map(formatCol)).toEqual([
      'JD KD 2S 4C 3S 6D 6S',
      '2D KC KS 5C 10D 8S 9C',
      '9H 9S 9D 10S 4S 8D 2H',
      'JC 5S QD QH 10H QS 6H',
      '5D AD JS 4H 8H 6C',
      '7H QC AS AC 2C 3D',
      '7C KH AH 4D JH 8C',
      '5H 3H 3C 7S 7D 10C',
    ]);
  });

  it('deals #617 and #1000000 identically to the observed deals', () => {
    const cols617 = dealGame(617);
    expect(cols617.map(formatCol)).toEqual([
      '7D 10D 10H KD 4C 4S JD',
      'AD 7S QC 5H QS 10S KS',
      '5C QD 3H 9S 9C 2H KC',
      '3S AC 9D 3C 9H 5D 4H',
      '5S 6D 6S 8S 7C JC',
      '8C 8H 8D 7H 6H 6C',
      '2D AS 3D 4D 2C JH',
      'AH KH 10C JS 2S QH',
    ]);

    const cols1M = dealGame(1_000_000);
    expect(cols1M.map(formatCol)).toEqual([
      '2D 9C KD JD 3H 10C 10S',
      '6H 3D 5H 7S 4S AS AH',
      '6S 7D 5D QD 3S 6D 9S',
      '10H 7C QH 8D KC 8H 4H',
      'JC QC JH 2H KH 2C',
      '3C AC 6C AD 9D QS',
      '4D 2S 9H 5C 7H 5S',
      '10D 4C KS 8C 8S JS',
    ]);
  });

  it('produces all 52 unique cards with Card.id aligned to suit*13+rank', () => {
    const cols = dealGame(617);
    const ids = cols.flat().map((c) => {
      expect(c.id).toBe(c.suit * 13 + c.rank);
      return c.id;
    });
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
    expect(makeCard(0, 1).id).toBe(1);
    expect(makeCard(3, 13).id).toBe(52);
  });

  it('clamps game numbers and generates random game numbers in 1..1000000', () => {
    expect(clampGameNumber(-5)).toBe(MIN_GAME_NUMBER);
    expect(clampGameNumber(0)).toBe(MIN_GAME_NUMBER);
    expect(clampGameNumber(12.9)).toBe(12);
    expect(clampGameNumber(2_000_000)).toBe(MAX_GAME_NUMBER);
    expect(clampGameNumber(Number.NaN)).toBe(MIN_GAME_NUMBER);

    for (let i = 0; i < 100; i++) {
      const picked = pickRandomGameNumber(i * 1234567);
      expect(picked).toBeGreaterThanOrEqual(MIN_GAME_NUMBER);
      expect(picked).toBeLessThanOrEqual(MAX_GAME_NUMBER);
      expect(Number.isInteger(picked)).toBe(true);
    }
  });
});
