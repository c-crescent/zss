/**
 * Seeded pseudo-random number generator (mulberry32).
 *
 * The simulation must never use Math.random(): with the same seed and the
 * same player actions, a turn must always produce the same result. That makes
 * bugs reproducible, tests reliable, and replays/saves trivial.
 *
 * Never create an Rng from a raw number in game code: derive one from the
 * run seed with deriveSeed() (see seed.ts) so each system has its own stream.
 *
 * The generator's whole state is one 32-bit integer, stored in GameState.rng,
 * so it is saved and loaded along with everything else.
 */

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  /** Uniformly random element. Throws on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** Random element, where each item's chance is proportional to its weight. */
  pickWeighted<T>(items: readonly T[], weight: (item: T) => number): T;
  /** Current internal state, to be written back into GameState. */
  state(): number;
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0;

  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    pick: (items) => {
      if (items.length === 0) throw new Error('pick() called on empty array');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    pickWeighted: (items, weight) => {
      const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
      if (total <= 0) throw new Error('pickWeighted() needs at least one positive weight');
      let roll = next() * total;
      for (const item of items) {
        roll -= Math.max(0, weight(item));
        if (roll < 0) return item;
      }
      return items[items.length - 1] as (typeof items)[number];
    },
    state: () => s,
  };
}
