import { CAPPED_STATS, statMax } from './humans';
import { newGame } from './newGame';
import { deriveSeed, STREAMS } from './seed';
import type { GameState } from './state';

/**
 * Test helper: the same game with every survivor's traits taken away, so a
 * test of a rule's plain numbers isn't thrown by whatever traits a seed gave
 * them. Their stats are kept within their (now plainer) maximums. Attribute
 * changes from the traits stay: tests read attributes from the survivors.
 */
export function withoutTraits(game: GameState): GameState {
  return {
    ...game,
    humans: game.humans.map((h) => {
      const plain = { ...h, traits: [] };
      const stats = { ...h.stats };
      for (const stat of CAPPED_STATS) stats[stat] = Math.min(stats[stat], statMax(plain, stat));
      return { ...plain, stats };
    }),
  };
}

const games = new Map<string, GameState>();

/**
 * Test helper: `newGame(seed)`, generated once per seed for the whole worker
 * (sim test files share workers). For tests that build many variations of the
 * same starting game in a loop: states are never mutated (the sim copies), so
 * sharing one is safe, but a test must not change what it gets back in place.
 */
export function sharedGame(seed: string): GameState {
  let game = games.get(seed);
  if (!game) {
    game = newGame(seed);
    games.set(seed, game);
  }
  return game;
}

/**
 * Test helper: `game` as it is, but with another seed's dice from here on. For
 * a test that plays one situation hundreds of times to count how often
 * something happens: generating a new game each time is most of the cost.
 */
export function withDiceOf(game: GameState, seed: string): GameState {
  return { ...game, seed, rng: deriveSeed(seed, STREAMS.turns) };
}
