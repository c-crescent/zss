import type { GameState } from './state';

/**
 * The end of a run: everyone has died, or they won and left on the trucks
 * (ENDINGS.seats). The game can still be looked at,
 * but every action is refused (the `can…` checks return GAME_OVER_REASON).
 */
export const GAME_OVER_REASON = 'The run is over: no survivors are left.';
export const LEFT_REASON = 'The run is over: everyone left on the trucks.';

type Ended = Pick<GameState, 'humans' | 'story'>;

/** Whether the group won and took the seats: the run is over, and nobody is there to act. */
export const hasLeft = (state: Pick<GameState, 'story'>): boolean => state.story.ending === 'seats';

export function isGameOver(state: Ended): boolean {
  return state.humans.length === 0 || hasLeft(state);
}

/** Why nothing can be done once the run is over, else null: the first line of every `can…` check. */
export function gameOverBlock(state: Ended): string | null {
  if (hasLeft(state)) return LEFT_REASON;
  return isGameOver(state) ? GAME_OVER_REASON : null;
}
