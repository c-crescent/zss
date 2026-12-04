import type { HumanId, MissionOrder, Tactics } from '..';
import type { GameState } from '../state';

/**
 * A bot plays the game through the same instant actions and orders a player
 * has (never around them). Each turn it receives the state and returns the
 * state after its instant actions (loot, build, repair, ...) plus what the
 * turn itself takes: mission orders, fight-or-flee tactics and rest orders.
 * It may only use what a player can see (see balanced.ts).
 */
export interface BotTurn {
  game: GameState;
  orders: MissionOrder[];
  tactics: Tactics;
  rests: HumanId[];
}

export interface Bot {
  name: string;
  play(game: GameState): BotTurn;
}
