import type { GameState } from './state';

/**
 * The end of a run: everyone has died. The game can still be looked at,
 * but every action is refused (the `can…` checks return GAME_OVER_REASON).
 */
export const GAME_OVER_REASON = 'The run is over: no survivors are left.';

export function isGameOver(state: Pick<GameState, 'humans'>): boolean {
  return state.humans.length === 0;
}

/** GAME_OVER_REASON once the run is over, else null: the first line of every `can…` check. */
export function gameOverBlock(state: Pick<GameState, 'humans'>): string | null {
  return isGameOver(state) ? GAME_OVER_REASON : null;
}
