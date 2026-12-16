import { produce } from 'immer';
import { BASE_RULES } from '@/content';
import { gameOverBlock } from '../gameOver';
import type { GameState } from '../state';
import { cleanText } from '../text';

/**
 * Renaming the base: an instant action. The name is cleaned (cleanText), and must be
 * non-empty and at most BASE_RULES.maxNameLength characters.
 */

/** Why the base can't be given this name, or null if it can. */
export function canRenameBase(
  state: Pick<GameState, 'humans' | 'story'>,
  name: string,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const trimmed = cleanText(name);
  if (trimmed.length === 0) return 'The base needs a name.';
  if (trimmed.length > BASE_RULES.maxNameLength) {
    return `The name can be at most ${BASE_RULES.maxNameLength} characters.`;
  }
  return null;
}

/** Gives the base a new name (cleaned). Instant; unchanged if refused. */
export function renameBase(state: GameState, name: string): GameState {
  if (canRenameBase(state, name)) return state;
  const trimmed = cleanText(name);
  if (trimmed === state.base.name) return state;
  return produce(state, (draft) => {
    draft.base.name = trimmed;
  });
}
