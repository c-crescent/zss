import type { GameState, Human } from '@/sim';
import type { HeartState } from '../../heartbeat';

/** Which of the four looks a survivor has on the board and on their own page: a fight counts most, then a bite. */
export function heartState(game: GameState, rests: readonly string[], human: Human): HeartState {
  const mission = game.missions.find((m) => m.humanIds.includes(human.id));
  if (mission?.encounter) return 'fighting';
  if (human.infection) return 'infected';
  return rests.includes(human.id) ? 'resting' : 'steady';
}
