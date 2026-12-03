/**
 * HORDE TRAITS
 *
 * What sets one horde apart from another of the same size. A horde at a
 * location, or one attacking the base, rolls 0 to 2 of these (never more
 * than one of a kind). A location's traits are hidden until it is scouted;
 * a base attack's are shown by the Watchtower, except those that come
 * unannounced (`unseen`). The rules that apply them are in
 * src/sim/encounters/horde.ts (and chances.ts, combat.ts, events/run.ts).
 *
 * `where`: 'any' hordes at a location or at the base; 'base' only attack the
 * base (a siege makes no sense at a location one can walk away from).
 * `weight`: how common, relative to the others.
 * `visit` and `base`: what it does, in a sentence, in each place.
 *
 * Numbers live in HORDE_TRAIT_RULES, so they can be tuned in one place.
 */

export interface HordeTraitDef {
  name: string;
  emoji: string;
  weight: number;
  where: 'any' | 'base';
  /** Shown beside the horde at a location. */
  visit: string;
  /** Shown beside an attack on the base. */
  base: string;
}

export const HORDE_TRAITS = {
  runners: {
    name: 'Runners',
    emoji: '💨',
    weight: 10,
    where: 'any',
    visit: 'Fast: much harder to get away from.',
    base: 'Fast: the defenders are caught off balance and fight worse.',
  },
  brutes: {
    name: 'Brutes',
    emoji: '🦍',
    weight: 10,
    where: 'any',
    visit: 'Heavy hitters: weapons wear out twice as fast.',
    base: 'Heavy hitters: they wreck the Static Defence and the defenders’ weapons.',
  },
  screamers: {
    name: 'Screamers',
    emoji: '📢',
    weight: 8,
    where: 'any',
    visit: 'Their cries draw more of the dead: the threat can grow each turn of a fight.',
    base: 'Their cries draw more of the dead: the attack comes in stronger.',
  },
  plague: {
    name: 'Plague carriers',
    emoji: '☣️',
    weight: 8,
    where: 'any',
    visit: 'Bites are 50% more likely.',
    base: 'Bites are 50% more likely.',
  },
  nightStalkers: {
    name: 'Night stalkers',
    emoji: '🌙',
    weight: 8,
    where: 'any',
    visit: 'Hunt in the dark: it is easier to be heard and harder to fight at night.',
    base: 'Hunt in the dark: the defenders fight worse at night.',
  },
  armoured: {
    name: 'Armoured',
    emoji: '🛡️',
    weight: 8,
    where: 'any',
    visit: 'Scraps of armour: bare hands do nothing and weak weapons do half damage.',
    base: 'Scraps of armour: bare hands do nothing and weak weapons do half damage.',
  },
  swarmers: {
    name: 'Swarmers',
    emoji: '🐜',
    weight: 8,
    where: 'any',
    visit: 'Too many to dodge: Endurance helps half as much and dodging is harder.',
    base: 'Too many to stop: a quarter of the attack climbs over the Static Defence.',
  },
  lurkers: {
    name: 'Lurkers',
    emoji: '👁️',
    weight: 8,
    where: 'any',
    visit:
      'Hidden among the rubble: the site is never quiet, however stealthy the group. Sharp Awareness helps.',
    base: 'Hidden among the rubble: they come with no warning, even from a Watchtower.',
  },
  weatherBound: {
    name: 'Weather-bound',
    emoji: '⛈️',
    weight: 8,
    where: 'any',
    visit:
      'Slowed by rain and driven on by heat: easier to flee in rain, harder to fight in a heat wave.',
    base: 'Slowed by rain and driven on by heat: weaker in rain, stronger in a heat wave.',
  },
  siege: {
    name: 'Siege',
    emoji: '🏚️',
    weight: 10,
    where: 'base',
    visit: '',
    base: 'They don’t leave: the attack comes in two or three waves, a turn apart.',
  },
} as const satisfies Record<string, HordeTraitDef>;

export type HordeTraitId = keyof typeof HORDE_TRAITS;

export const HORDE_TRAIT_IDS = Object.keys(HORDE_TRAITS) as HordeTraitId[];

/** The numbers behind each trait, and how traits are rolled. */
export const HORDE_TRAIT_RULES = {
  /**
   * Chance (0–1) a horde at a location has a trait at all, by its zombie tier
   * (bigger hordes are likelier to stand out), and an attack on the base.
   * Having one, the chance of a second is `second`.
   */
  chance: {
    few: 0.2,
    moderate: 0.35,
    many: 0.5,
    excessive: 0.6,
    overwhelming: 0.7,
    base: 0.6,
  },
  second: 0.3,

  /** Runners: points off the flee target at a location; share of each defender's fight score kept at the base. */
  runners: { fleeTarget: 25, baseFightMultiplier: 0.85 },
  /** Brutes: weapon wear is multiplied; at the base the Static Defence loses this much for each point it absorbs. */
  brutes: { wearMultiplier: 2, baseWallLoss: 1.5 },
  /**
   * Screamers: each turn of a fight, a chance (percent) of `extraThreat`
   * more threat, lowered by 1 per `stealthPerPoint` average Stealth, never under `minChance`.
   * At the base the attack is `baseStrengthMultiplier` times as strong.
   */
  screamers: {
    chance: 30,
    minChance: 5,
    stealthPerPoint: 1,
    extraThreat: 50,
    baseStrengthMultiplier: 1.25,
  },
  /** Plague carriers: bite chance multiplier (the infection itself is normal). */
  plague: { biteMultiplier: 1.5 },
  /** Night stalkers: the night alert bonus flips to a penalty; at night fight scores are also multiplied. */
  nightStalkers: { fightMultiplier: 0.9 },
  /** Armoured: a weapon with damage under this does `weakMultiplier` of its fight score; bare hands do nothing. */
  armoured: { damageThreshold: 20, weakMultiplier: 0.5 },
  /** Swarmers: Endurance is divided by this against them; points off each dodge target; share of an attack the Static Defence can take. */
  swarmers: { enduranceDivisor: 2, dodgePenalty: 20, baseWallShare: 0.75 },
  /** Lurkers: the alert chance can't fall below `floor` less 1 per `awarenessPerPoint` average Awareness, never under `minFloor`. */
  lurkers: { floor: 20, awarenessPerPoint: 4, minFloor: 5 },
  /** Weather-bound: points added to the flee target in rain; fight score multiplier in a heat wave; the base attack's strength multipliers. */
  weatherBound: {
    rainFlee: 15,
    heatFightMultiplier: 0.9,
    rainStrengthMultiplier: 0.85,
    heatStrengthMultiplier: 1.1,
  },
  /** Siege: how many waves (min, max), and how much stronger the attack is in all than a single one. */
  siege: { waves: { min: 2, max: 3 }, totalMultiplier: 1.2 },
} as const;
