import { produce } from 'immer';
import type { ColourTagId } from '@/content';
import { gameOverBlock } from './gameOver';
import type { HumanId } from './humans';
import type { GameState } from './state';

/**
 * Colour tags (instant, cosmetic): the player can mark a survivor with one of
 * the COLOUR_TAGS colours, shown as a chevron by their name, or clear it.
 * Several survivors may share a colour.
 */

/** Why `humanId` can't be given `tag` (or have it cleared, with null), or null if they can. */
export function canSetColourTag(
  state: Pick<GameState, 'humans' | 'story'>,
  humanId: HumanId,
  tag: ColourTagId | null,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (human.colourTag === tag) return tag ? 'Already that colour.' : 'Not tagged.';
  return null;
}

/** Tags a survivor with a colour, or clears it (null). Unchanged if not allowed. */
export function setColourTag(
  state: GameState,
  humanId: HumanId,
  tag: ColourTagId | null,
): GameState {
  if (canSetColourTag(state, humanId, tag)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (human) human.colourTag = tag;
  });
}
