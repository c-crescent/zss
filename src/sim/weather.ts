import { WEATHER, WEATHER_IDS, WEATHER_RULES, type WeatherId } from '@/content';
import { addLog } from './log';
import { createRng } from './rng';
import { deriveSeed, STREAMS } from './seed';
import type { GameState } from './state';
import { TURNS_PER_DAY } from './time';
import { traitMod, type Human } from './humans';

/**
 * Weather (numbers in WEATHER_RULES, kinds in WEATHER, src/content/weather.ts).
 * At the start of each turn (runWeather phase, after the clock moves on)
 * weather that has run its course ends; then, if none is active and at
 * least WEATHER_RULES.gapDays have passed since the last one ended, there's
 * WEATHER_RULES.chancePerTurn that a new one starts this turn, of a random
 * kind (never the same as the last one) and its own length, all from the
 * `weather/turn<n>` stream. Only one kind at a time. Start and end are logged.
 * The five kinds and what they do are in WEATHER and WEATHER_RULES; the
 * helpers here are the ones many systems share (stamina, thirst, hunger,
 * the watchtower, the sneak and flee numbers), and what only happens at the
 * base or to a survivor is in weatherEffects.ts.
 */

/** Weather happening now: its kind, and the first turn it's over. */
export interface Weather {
  kind: WeatherId;
  startedAtTurn: number;
  /** The first turn without it (it lasts from startedAtTurn up to, not including, this). */
  endsAtTurn: number;
}

/** GameState.weather: what's happening now, and when the last weather ended. */
export interface WeatherState {
  current: Weather | null;
  /** The kind of the latest spell (running or over), so the next one is never the same; null before the first. */
  lastKind: WeatherId | null;
  /** The turn the last weather ended (it's over from then on), or null if there's been none. */
  lastEndedAtTurn: number | null;
}

export const noWeather = (): WeatherState => ({
  current: null,
  lastKind: null,
  lastEndedAtTurn: null,
});

/** The weather this turn, or null. */
export function weatherNow(state: Pick<GameState, 'weather' | 'turnsElapsed'>): Weather | null {
  const w = state.weather.current;
  return w && state.turnsElapsed < w.endsAtTurn ? w : null;
}

/** Whether it's `kind` weather this turn. */
export const isWeather = (state: Pick<GameState, 'weather' | 'turnsElapsed'>, kind: WeatherId) =>
  weatherNow(state)?.kind === kind;

/** Turns of weather left, including this one (0 with none). */
export function weatherTurnsLeft(state: Pick<GameState, 'weather' | 'turnsElapsed'>): number {
  const w = weatherNow(state);
  return w ? w.endsAtTurn - state.turnsElapsed : 0;
}

/** Extra stamina a turn of travelling costs now (rain). */
export const travelStaminaExtra = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  isWeather(state, 'rain') ? WEATHER_RULES.rainTravelStaminaCost : 0;

/** Extra thirst everyone loses this turn (heat wave). */
export const thirstExtra = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  isWeather(state, 'heatWave') ? WEATHER_RULES.heatWaveExtraThirst : 0;

/** Stamina a rest restores less now (heat wave). */
export const restHeatLoss = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  isWeather(state, 'heatWave') ? WEATHER_RULES.heatRestStaminaLoss : 0;

/** Extra hunger everyone loses this turn (cold snap). */
export const hungerExtra = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  isWeather(state, 'coldSnap') ? WEATHER_RULES.coldExtraHunger : 0;

/**
 * How many turns ahead the watchtower sees now: `normal`, halved (rounded
 * down) in rain, and no more than 2 in fog.
 */
export function warningTurns(
  state: Pick<GameState, 'weather' | 'turnsElapsed'>,
  normal: number,
): number {
  if (isWeather(state, 'fog')) return Math.min(normal, WEATHER_RULES.fogWatchtowerTurns);
  return isWeather(state, 'rain')
    ? Math.floor(normal * WEATHER_RULES.rainWatchtowerFactor)
    : normal;
}

/** Points the weather `kind` takes off the chance of alerting a horde (rain, storm, fog). */
export function alertCover(kind: WeatherId | null | undefined): number {
  if (kind === 'rain') return WEATHER_RULES.rainAlertReduction;
  if (kind === 'storm') return WEATHER_RULES.stormAlertReduction;
  if (kind === 'fog') return WEATHER_RULES.fogAlertReduction;
  return 0;
}

/** Points the weather `kind` adds to the flee target (cold snap, fog). */
export function fleeHelp(kind: WeatherId | null | undefined): number {
  if (kind === 'coldSnap') return WEATHER_RULES.coldFleeBonus;
  if (kind === 'fog') return WEATHER_RULES.fogFleeBonus;
  return 0;
}

/** Whether vehicles can be driven now (not in fog). */
export const canDriveNow = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  !isWeather(state, 'fog');

/** Extra durability each driven vehicle loses this turn (storm). */
export const extraVehicleWear = (state: Pick<GameState, 'weather' | 'turnsElapsed'>) =>
  isWeather(state, 'storm') ? WEATHER_RULES.stormExtraVehicleWear : 0;

/** Turn phase, at the start of each turn: weather ends, or may begin. Logged. */
export function runWeather(draft: GameState): void {
  const now = draft.turnsElapsed;
  const w = draft.weather;
  if (w.current && now >= w.current.endsAtTurn) {
    addLog(draft, {
      turn: now,
      tone: 'info',
      message: `The ${WEATHER[w.current.kind].name.toLowerCase()} is over.`,
    });
    w.lastEndedAtTurn = w.current.endsAtTurn;
    w.current = null;
  }
  if (w.current) return;
  const gap = WEATHER_RULES.gapDays * TURNS_PER_DAY;
  if (w.lastEndedAtTurn !== null && now - w.lastEndedAtTurn < gap) return;

  const rng = createRng(deriveSeed(draft.seed, `${STREAMS.weather}/turn${now}`));
  if (!rng.chance(WEATHER_RULES.chancePerTurn)) return;
  // Never the same kind twice in a row.
  const kinds = WEATHER_IDS.filter((k) => k !== w.lastKind);
  const kind = rng.pickWeighted(kinds, (k) => WEATHER[k].weight);
  const { min, max } = WEATHER[kind].turns;
  const turns = rng.int(min, max);
  w.current = { kind, startedAtTurn: now, endsAtTurn: now + turns };
  w.lastKind = kind;
  addLog(draft, {
    turn: now,
    tone: 'warn',
    message: `${WEATHER[kind].emoji} ${WEATHER[kind].name}: ${WEATHER[kind].description}`,
  });
}

/**
 * The extra stamina a survivor spends travelling in rain: the usual cost, none
 * for someone Weatherproof, plus what Thin-Skinned adds. 0 when it isn't raining.
 */
export function travelStaminaExtraFor(
  state: Pick<GameState, 'weather' | 'turnsElapsed'>,
  human: Pick<Human, 'traits'>,
): number {
  const rain = travelStaminaExtra(state);
  if (rain === 0 || traitMod(human, 'ignoreRain') > 0) return 0;
  return Math.max(0, rain + traitMod(human, 'rainStamina'));
}

/** The extra thirst a survivor loses in a heat wave, with their traits (0 when it isn't hot). */
export function thirstExtraFor(
  state: Pick<GameState, 'weather' | 'turnsElapsed'>,
  human: Pick<Human, 'traits'>,
): number {
  const heat = thirstExtra(state);
  if (heat === 0 || traitMod(human, 'ignoreHeat') > 0) return 0;
  return Math.max(0, heat + traitMod(human, 'heatThirst'));
}
