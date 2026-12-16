/**
 * Run seeds.
 *
 * Every run (new game) has a seed: a short public code like "K7M2-QX9D" that
 * players can see, share and type in. The same seed always produces the same
 * run (same survivors, same events), as long as the game version is the same.
 *
 * Players may also type any text as a seed ("zombies", "my lucky run").
 * Seeds are normalised first (trimmed, upper-cased), so "k7m2-qx9d" and
 * "K7M2-QX9D" are the same run.
 *
 * ## Random streams
 *
 * Each random system gets its own independent stream, derived from the seed
 * and a stream name:
 *
 *     createRng(deriveSeed(seed, 'survivors'))
 *
 * This matters for a roguelike: if every system drew from one shared
 * generator, adding a single extra random roll to survivor generation would
 * shift every number after it and change the whole run. With separate
 * streams, a change to one system leaves the others' outcomes untouched.
 * Pick a new, unique stream name for each new system.
 */
import { cleanText, MAX_SEED_LENGTH } from './text';

/** Characters used in generated seeds: no 0/O, 1/I/L or U, so seeds are easy to read aloud. */
export const SEED_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Generated seeds are two groups of this many characters, e.g. "K7M2-QX9D". */
const GROUP_LENGTH = 4;

/**
 * Creates a fresh random seed code. The randomness is passed in (normally
 * Math.random, from outside the sim) so this function stays pure and testable.
 */
export function generateSeed(random: () => number): string {
  const char = () => SEED_ALPHABET[Math.floor(random() * SEED_ALPHABET.length)] ?? '2';
  const group = () => Array.from({ length: GROUP_LENGTH }, char).join('');
  return `${group()}-${group()}`;
}

/** Canonical form of a seed typed by a player. */
export function normalizeSeed(input: string): string {
  return cleanText(input).slice(0, MAX_SEED_LENGTH).trim().toUpperCase();
}

/**
 * Turns a seed plus a stream name into a 32-bit number for createRng().
 *
 * cyrb53 string hash, then a murmur3 finaliser so that similar inputs
 * ("survivors/h1", "survivors/h2") give unrelated streams. Do not change this
 * function: doing so changes the outcome of every seed ever shared.
 */
export function deriveSeed(seed: string, stream: string): number {
  const text = `${seed}/${stream}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  // Combine both halves, then fully mix (murmur3 fmix32).
  let h = (h1 ^ Math.imul(h2, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Names of the random streams. One per system; never reuse or rename them. */
export const STREAMS = {
  /** Turn-by-turn randomness during play (stored in GameState.rng). */
  turns: 'turns',
  /** Starting survivors. Each survivor gets a sub-stream: `survivors/h1`, ... */
  survivors: 'survivors',
  /** Starting relationships. Each direction gets a sub-stream: `relationships/h1/h2`, ... */
  relationships: 'relationships',
  /** Locations, one sub-stream per weekly slot: `locations/week2/3`. */
  locations: 'locations',
  /** The base's starting supplies (`base`; materials from `base/materials`). */
  base: 'base',
  /** Base events: `events/block3` (caravan and horde), `events/raid/day20`, `events/caravan/3` (its goods). */
  events: 'events',
  /** Starting packages: which are offered (`packages`), and each one's contents (`packages/chef`). */
  packages: 'packages',
  /** Survivors answering the radio tower's call: one sub-stream per turn, `radio/turn12`. */
  radio: 'radio',
  /** Weather: one sub-stream per turn, `weather/turn12` (the chance, then kind and length). */
  weather: 'weather',
  /** A scout's Awareness rolls: one sub-stream per mission, `awareness/m3-loc-scout`. */
  awareness: 'awareness',
  /** Special locations (big caches): one sub-stream per week, `special/week3`. */
  special: 'special',
  /** Bites (`infection/turn12/h3`) and treatment rolls (`infection/clean/h3/turn12`); never the turns stream. */
  infection: 'infection',
  /** Green Thumb's extra vegetable: one sub-stream per turn, `garden/turn12` (never the turns stream). */
  garden: 'garden',
  /** Horde traits: `hordeTraits/loc/w2-3` for a location's horde, `hordeTraits/base/turn40` for an attack (never the turns stream). */
  hordeTraits: 'hordeTraits',
  /** Discipline sparing someone stress: one sub-stream per turn and survivor, `discipline/turn12/h3` (never the turns stream). */
  discipline: 'discipline',
  /** Who is behind a raid: one sub-stream per raid, `raiders/turn40` (never the events stream). */
  raiders: 'raiders',
  /** Story events: `storyEvents/slot2/day` (when), `storyEvents/slot2/event` (which), `storyEvents/knock/ask` (how a choice goes). */
  storyEvents: 'storyEvents',
} as const;
