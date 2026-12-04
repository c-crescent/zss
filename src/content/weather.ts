/**
 * WEATHER
 *
 * Random weather that comes and goes (see src/sim/weather.ts and
 * src/sim/weatherEffects.ts). Only one kind at a time, never the same kind
 * twice in a row, and never too soon after the last. Weather doesn't care
 * about caravans, horde attacks or raids: they can all happen at once.
 *
 * Every kind helps one thing and hurts another. Time is in turns (4 a day)
 * unless it says days.
 */

export interface WeatherDef {
  name: string;
  /** Shown beside the clock while it lasts. */
  emoji: string;
  /** What it does, in a sentence (the tooltip). */
  description: string;
  /** How likely this kind is when weather comes (relative weight). */
  weight: number;
  /** How long a spell lasts, in turns (inclusive). */
  turns: { min: number; max: number };
}

export const WEATHER = {
  rain: {
    name: 'Rain',
    emoji: '🌧️',
    description:
      'Travelling costs 1 more stamina a turn, and the watchtower sees only half as far ahead. The noise is covered, so sneaking is easier, and a Well collects a bonus Water Bottle every turn.',
    weight: 3,
    turns: { min: 1, max: 6 },
  },
  heatWave: {
    name: 'Heat',
    emoji: '🔥',
    description:
      'Everyone gets thirsty faster: 2 more thirst a turn. Food spoils faster unless it is kept cold, the Garden gives half as much, and resting restores less stamina.',
    weight: 2,
    turns: { min: 1, max: 6 },
  },
  coldSnap: {
    name: 'Cold snap',
    emoji: '❄️',
    description:
      'Everyone gets hungrier faster, the Garden stops growing and the Generator burns more fuel. Stored food keeps, and the dead are slow, so fleeing is easier. A base without power suffers: rest restores half the stamina, survivors there gain stress, and the tired lose health.',
    weight: 2,
    turns: { min: 3, max: 8 },
  },
  storm: {
    name: 'Storm',
    emoji: '⛈️',
    description:
      'Thunder covers every sound, so sneaking is much easier, and a Well collects a bonus Water Bottle every turn. But the base loses power, the radio tower gets no calls, vehicles wear faster, and lightning may strike anyone away from the base.',
    weight: 1,
    turns: { min: 1, max: 3 },
  },
  fog: {
    name: 'Fog',
    emoji: '🌫️',
    description:
      'Sneaking and fleeing are easier. But vehicles can’t be driven, the watchtower sees only 2 turns ahead, and scouts notice half as much.',
    weight: 2,
    turns: { min: 4, max: 10 },
  },
} as const satisfies Record<string, WeatherDef>;

export type WeatherId = keyof typeof WEATHER;

export const WEATHER_IDS = Object.keys(WEATHER) as WeatherId[];

export const WEATHER_RULES = {
  /** Chance each turn that weather starts, when it can. */
  chancePerTurn: 0.1,
  /** After weather ends, none can start for this many days. */
  gapDays: 3,

  /** Rain: extra stamina each turn of travelling (on foot or by vehicle). */
  rainTravelStaminaCost: 1,
  /** Rain: the watchtower sees this fraction as far ahead (rounded down). */
  rainWatchtowerFactor: 0.5,
  /** Rain: points off the chance of alerting a horde. */
  rainAlertReduction: 5,
  /** Rain: chance each turn that a built Well collects one extra Water Bottle (1 = always). */
  rainBarrelChance: 1,

  /** Heat wave: extra thirst lost by everyone each turn. */
  heatWaveExtraThirst: 2,
  /** Heat wave: food spoils one turn sooner every this many turns (2 = 50% faster). */
  heatSpoilEveryTurns: 2,
  /** Heat wave: the Garden gives a crop only every this many turns (2 = half). */
  heatGardenEveryTurns: 2,
  /** Heat wave: stamina a rest restores less. */
  heatRestStaminaLoss: 5,

  /** Cold snap: extra hunger lost by everyone each turn. */
  coldExtraHunger: 1,
  /** Cold snap: points added to the flee target (the dead are slow). */
  coldFleeBonus: 10,
  /** Cold snap: the Generator burns an extra turn of fuel every this many turns (2 = 1.5× as much). */
  coldFuelExtraEveryTurns: 2,
  /** Cold snap, base without power: resting restores this share of the stamina. */
  coldUnpoweredRestFactor: 0.5,
  /** Cold snap, base without power: stress each survivor at the base gains... */
  coldUnpoweredStress: 1,
  /** ...once every this many turns (2 = every other turn). */
  coldUnpoweredStressEveryTurns: 2,
  /** Cold snap, base without power: health lost a turn by a survivor at the base with stamina under the limit. */
  coldExposureHealth: 1,
  /** Cold snap, base without power: stamina under this means exposure. */
  coldExposureStaminaBelow: 20,

  /** Storm: points off the chance of alerting a horde. */
  stormAlertReduction: 10,
  /** Storm: chance each turn that a built Well collects one extra Water Bottle. */
  stormBarrelChance: 1,
  /** Storm: extra durability each driven vehicle loses a turn. */
  stormExtraVehicleWear: 1,
  /** Storm: chance each turn that lightning strikes a survivor away from the base. */
  lightningChance: 0.05,
  /** Storm: each point of Luck lowers the strike chance by this much (never under the minimum). */
  lightningLuckReduction: 0.001,
  /** Storm: the lowest the strike chance goes. */
  lightningMinChance: 0.005,
  /** Storm: health a strike takes (never below 1). */
  lightningDamage: 20,
  /** Storm: trauma a strike adds. */
  lightningTrauma: 1,

  /** Fog: points off the chance of alerting a horde. */
  fogAlertReduction: 10,
  /** Fog: points added to the flee target. */
  fogFleeBonus: 10,
  /** Fog: how many turns ahead the watchtower sees. */
  fogWatchtowerTurns: 2,
  /** Fog: the share of their Awareness a scout rolls with. */
  fogAwarenessFactor: 0.5,
} as const;
