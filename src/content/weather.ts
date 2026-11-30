/**
 * WEATHER
 *
 * Random weather that comes and goes (see src/sim/weather.ts). Only one kind
 * at a time, and never too soon after the last. Weather doesn't care about
 * caravans, horde attacks or raids: they can all happen at once.
 *
 * Time is in turns (4 a day) unless it says days.
 */

export interface WeatherDef {
  name: string;
  /** Shown beside the clock while it lasts. */
  emoji: string;
  /** What it does, in a sentence (the tooltip). */
  description: string;
  /** How likely this kind is when weather comes (relative weight). */
  weight: number;
}

export const WEATHER = {
  rain: {
    name: 'Rain',
    emoji: '🌧️',
    description:
      'Travelling costs 1 more stamina a turn, and the watchtower sees only half as far ahead.',
    weight: 1,
  },
  heatWave: {
    name: 'Heat wave',
    emoji: '🔥',
    description: 'Everyone gets thirsty faster: 2 more thirst a turn.',
    weight: 1,
  },
} as const satisfies Record<string, WeatherDef>;

export type WeatherId = keyof typeof WEATHER;

export const WEATHER_IDS = Object.keys(WEATHER) as WeatherId[];

export const WEATHER_RULES = {
  /** Chance each turn that weather starts, when it can. */
  chancePerTurn: 0.1,
  /** How long it lasts, in turns (inclusive). */
  durationTurns: { min: 1, max: 6 },
  /** After weather ends, none can start for this many days. */
  gapDays: 3,
  /** Rain: extra stamina each turn of travelling (on foot or by vehicle). */
  rainTravelStaminaCost: 1,
  /** Rain: the watchtower sees this fraction as far ahead (rounded down). */
  rainWatchtowerFactor: 0.5,
  /** Heat wave: extra thirst lost by everyone each turn. */
  heatWaveExtraThirst: 2,
} as const;
