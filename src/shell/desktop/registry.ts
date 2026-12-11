import type { Attachment } from 'svelte/attachments';
import { m } from '../../paraglide/messages';
import { drawHeartsIcon } from '../games/heartsIcon';
import { drawMinesweeperIcon } from '../games/minesweeperIcon';
import { drawSolitaireIcon } from '../icons';

export type GameId = 'solitaire' | 'minesweeper' | 'hearts';

export interface GameAppDefinition {
  readonly id: GameId;
  readonly getTitle: () => string;
  readonly icon: Attachment<HTMLCanvasElement>;
}

export const GAME_REGISTRY: readonly GameAppDefinition[] = [
  {
    id: 'solitaire',
    getTitle: () => m.app_title(),
    icon: drawSolitaireIcon,
  },
  {
    id: 'minesweeper',
    getTitle: () => m.mines_app_title(),
    icon: drawMinesweeperIcon,
  },
  {
    id: 'hearts',
    getTitle: () => m.hearts_app_title(),
    icon: drawHeartsIcon,
  },
];

export const GAME_IDS: readonly GameId[] = GAME_REGISTRY.map((g) => g.id);
