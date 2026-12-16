import { produce } from 'immer';
import { removeSurvivor } from './deaths';
import { gameOverBlock } from './gameOver';
import { griefFor } from './grief';
import type { HumanId } from './humans';
import type { GameState } from './state';

/**
 * Voluntary exile (docs/humans.md): an instant action that sends a survivor
 * away for good. Those close to them grieve exactly as for a turning exile
 * (GRIEF_RULES.loss through removeSurvivor, grief.ts); their belongings stay
 * where they were. The last survivor can't be exiled, and nothing can be done
 * once the run is over.
 */

/** The cause written to `fallen` for a voluntary exile. */
export const EXILE_CAUSE = 'Exiled';

/** Why `humanId` can't be exiled now, or null. */
export function canExileHuman(
  state: Pick<GameState, 'humans' | 'story'>,
  humanId: HumanId,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (state.humans.length === 1) return `${human.info.firstName} is the last survivor.`;
  return null;
}

/**
 * Who would grieve if `humanId` were exiled, and how much: the same loss
 * table as a death or a turning exile (grief.ts), for the confirm dialog.
 */
export function exileGrief(
  state: Pick<GameState, 'humans' | 'missions' | 'story'>,
  humanId: HumanId,
): { name: string; trauma: number; stress: number }[] {
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return [];
  return griefFor(state, human).map(({ name, trauma, stress }) => ({ name, trauma, stress }));
}

/** Sends a survivor away for good (instant). Unchanged if refused (see canExileHuman). */
export function exileHuman(state: GameState, humanId: HumanId): GameState {
  if (canExileHuman(state, humanId)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    removeSurvivor(draft, human, EXILE_CAUSE, (name, place) => `${name} was exiled from ${place}.`);
  });
}
