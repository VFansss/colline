import type { Attachment } from 'svelte/attachments';
import { m } from '../../paraglide/messages';
import { drawSolitaireIcon } from '../icons';
import { drawSpiderIcon } from '../games/spiderIcon';

export type GameId = 'solitaire' | 'spider';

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
    id: 'spider',
    getTitle: () => m.spider_title(),
    icon: drawSpiderIcon,
  },
];

export const GAME_IDS: readonly GameId[] = GAME_REGISTRY.map((g) => g.id);
