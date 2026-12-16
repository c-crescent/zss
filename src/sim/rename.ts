import { produce } from 'immer';
import { HUMAN_RULES } from '@/content';
import { gameOverBlock } from './gameOver';
import { fullName, type HumanId } from './humans';
import type { GameState } from './state';
import { cleanText } from './text';

/**
 * Renaming a survivor: an instant, cosmetic action. The name is free text
 * (it doesn't have to be "first last"): it is cleaned (cleanText: no control or
 * invisible characters, spaces collapsed), must be non-empty, at
 * most HUMAN_RULES.maxNameLength characters, and not taken by another
 * survivor (ignoring capitals). It's stored as the whole `firstName`, with an
 * empty `lastName`, so fullName() shows exactly what the player typed.
 */

/** Why `humanId` can't be given this name, or null if they can. */
export function canRenameHuman(
  state: Pick<GameState, 'humans' | 'radioRecruit' | 'story'>,
  humanId: HumanId,
  name: string,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const trimmed = cleanText(name);
  if (trimmed.length === 0) return 'A survivor needs a name.';
  if (trimmed.length > HUMAN_RULES.maxNameLength) {
    return `The name can be at most ${HUMAN_RULES.maxNameLength} characters.`;
  }
  const others = [...state.humans.filter((h) => h.id !== humanId), state.radioRecruit];
  const taken = others.some((h) => h && fullName(h).toLowerCase() === trimmed.toLowerCase());
  return taken ? 'Another survivor already has that name.' : null;
}

/** Gives a survivor a new name (trimmed). Instant; unchanged if refused. */
export function renameHuman(state: GameState, humanId: HumanId, name: string): GameState {
  if (canRenameHuman(state, humanId, name)) return state;
  const trimmed = cleanText(name);
  const human = state.humans.find((h) => h.id === humanId);
  if (!human || fullName(human) === trimmed) return state;
  return produce(state, (draft) => {
    const target = draft.humans.find((h) => h.id === humanId);
    if (!target) return;
    target.info.firstName = trimmed;
    target.info.lastName = '';
  });
}
