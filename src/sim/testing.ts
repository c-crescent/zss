import { CAPPED_STATS, statMax } from './humans';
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
