import {
  FACILITY_EFFECTS,
  ITEMS,
  WEATHER_RULES,
  type FacilityId,
  type FoodRestores,
} from '@/content';
import { addItem, traitMod, type Human } from '../humans';
import { addLog } from '../log';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { whereabouts } from '../missions';
import type { GameState } from '../state';
import { facilityLevel } from './building';
import { fitsInStorage } from '../storage';
import { TURNS_PER_DAY } from '../time';
import { isWeather } from '../weather';

/**
 * What finished facilities do (numbers in FACILITY_EFFECTS,
 * src/content/base/facilities.ts):
 *   - Sleeping Area: resting at the base restores more stamina, and at
 *     level 2 eases stress (see applyNeeds)
 *   - Latrine & Showers: resting at the base eases stress, the Garden
 *     ripens sooner; hot showers at level 2 are in showers.ts
 *   - Dining Area: food eaten at the base restores more (see lookAfterThemselves)
 *   - Kitchen: food eaten at the base eases stress (foodRelief)
 *   - Clinic: resting at the base heals health, and trauma at level 2 (restRecovery)
 *   - Garden: from a few days after it's finished, a vegetable every turn (× level)
 *   - Well: a Water Bottle every turn (× level)
 *   - Generator: electricity for the whole base while it runs (generator.ts)
 */

/** Whether the base has finished building `facility`. */
export const hasFacility = (state: Pick<GameState, 'base'>, facility: FacilityId) =>
  state.base.facilities.includes(facility);

/**
 * Stamina a survivor regains resting this turn: `base`, twice that at a base
 * with a Sleeping Area, and 20% more again (rounded) at its level 2.
 */
export function restStamina(state: Pick<GameState, 'base'>, atBase: boolean, base: number): number {
  const level = atBase ? facilityLevel(state, 'sleepingArea') : 0;
  if (level === 0) return base;
  const fx = FACILITY_EFFECTS.sleepingArea;
  const doubled = base * fx.restStaminaMultiplier;
  return level >= 2 ? Math.round(doubled * fx.level2.staminaMultiplier) : doubled;
}

/**
 * Stress resting eases this turn at the base: 1 with a level 2 Sleeping
 * Area, 1 with a Latrine & Showers (both add up); else 0. Resting eases no
 * stress by itself, only through these.
 */
export function restExtraStressRelief(state: Pick<GameState, 'base'>, atBase: boolean): number {
  if (!atBase) return 0;
  const beds =
    facilityLevel(state, 'sleepingArea') >= 2
      ? FACILITY_EFFECTS.sleepingArea.level2.extraStressRelief
      : 0;
  const latrine = hasFacility(state, 'latrine') ? FACILITY_EFFECTS.latrine.restStressRelief : 0;
  return beds + latrine;
}

/**
 * Health and trauma a survivor resting at the base regains this turn: a
 * Clinic gives health, and from its level 2 eases trauma too. Nothing while
 * feverish or critical (`sick`), or away from the base.
 */
export function restRecovery(
  state: Pick<GameState, 'base'>,
  atBase: boolean,
  sick: boolean,
): { health: number; trauma: number } {
  const level = atBase && !sick ? facilityLevel(state, 'clinic') : 0;
  if (level === 0) return { health: 0, trauma: 0 };
  const fx = FACILITY_EFFECTS.clinic;
  return { health: fx.restHealth, trauma: level >= fx.restTraumaLevel ? fx.restTrauma : 0 };
}

/**
 * Stamina restored and stress eased by a food eaten at `atBase`. A meal gives
 * its own `relief`; any food that fills hunger (`feeds`) eases
 * `mealStressPerLevel` stress per Kitchen level at the base. A Dining Area
 * then raises the stamina (rounded) and the stress eased (rounded up) by its
 * multiplier.
 */
export function foodRelief(
  state: Pick<GameState, 'base'>,
  atBase: boolean,
  relief: { stamina: number; stress: number } | undefined,
  eater?: Pick<Human, 'traits'>,
  feeds = false,
): { stamina: number; stress: number } {
  const kitchen =
    atBase && feeds
      ? facilityLevel(state, 'kitchen') * FACILITY_EFFECTS.kitchen.mealStressPerLevel
      : 0;
  if (!relief && kitchen === 0) return { stamina: 0, stress: 0 };
  const m =
    atBase && hasFacility(state, 'diningArea')
      ? FACILITY_EFFECTS.diningArea.foodRestoresMultiplier
      : 1;
  const comfort = relief && eater ? traitMod(eater, 'mealStress') : 0; // Comfort Eater
  const stress = Math.max(0, (relief?.stress ?? 0) + comfort + kitchen);
  return { stamina: Math.round((relief?.stamina ?? 0) * m), stress: Math.ceil(stress * m) };
}

/** What food restores when eaten: its own amounts, more (rounded) at a base with a Dining Area. */
export function foodRestores(
  state: Pick<GameState, 'base'>,
  atBase: boolean,
  restores: FoodRestores,
  eater?: Pick<Human, 'traits'>,
): { hunger: number; thirst: number } {
  const m =
    atBase && hasFacility(state, 'diningArea')
      ? FACILITY_EFFECTS.diningArea.foodRestoresMultiplier
      : 1;
  // Good Digestion and Picky Eater scale it on top of the Dining Area.
  const t = 1 + (eater ? traitMod(eater, 'foodPercent') : 0) / 100;
  return {
    hunger: Math.round((restores.hunger ?? 0) * m * t),
    thirst: Math.round((restores.thirst ?? 0) * m * t),
  };
}

/** Chance that a Well collects a bonus bottle this turn: rain 25%, storm 50%, otherwise none. */
function weatherBarrelChance(state: Pick<GameState, 'weather' | 'turnsElapsed'>): number {
  if (isWeather(state, 'rain')) return WEATHER_RULES.rainBarrelChance;
  if (isWeather(state, 'storm')) return WEATHER_RULES.stormBarrelChance;
  return 0;
}

/** Whether the Garden grows this turn: not in a cold snap, only every other turn in a heat wave. */
function gardenGrowsNow(state: Pick<GameState, 'weather' | 'turnsElapsed'>): boolean {
  if (isWeather(state, 'coldSnap')) return false;
  if (isWeather(state, 'heatWave'))
    return state.turnsElapsed % WEATHER_RULES.heatGardenEveryTurns === 0;
  return true;
}

/**
 * Turn phase: a finished Well adds FACILITY_EFFECTS.well.perTurn Water
 * Bottles per level to base storage three turns in four (it runs dry one turn
 * in every FACILITY_EFFECTS.well.dryEvery), and one more every turn it rains or storms (not logged: it would
 * flood the log), unless storage has no room for them.
 */
export function drawWater(draft: GameState): void {
  if (!hasFacility(draft, 'well')) return;
  const { item } = FACILITY_EFFECTS.well;
  // The Well itself runs dry one turn in every `dryEvery`; rain and storms fill the barrel on top.
  const perTurn =
    draft.turnsElapsed % FACILITY_EFFECTS.well.dryEvery !== FACILITY_EFFECTS.well.dryEvery - 1
      ? FACILITY_EFFECTS.well.perTurn * facilityLevel(draft, 'well')
      : 0;
  // Rain and storms fill the Well's barrel: a chance of one extra bottle (own roll per turn,
  // made either way so a full store doesn't shift later rolls).
  const barrel = weatherBarrelChance(draft);
  const bonus =
    barrel > 0 &&
    createRng(deriveSeed(draft.seed, `${STREAMS.weather}/barrel/turn${draft.turnsElapsed}`)).chance(
      barrel,
    )
      ? 1
      : 0;
  const total = perTurn + bonus;
  if (!fitsInStorage(draft, item, total)) return;
  draft.baseInventory = addItem(draft.baseInventory, item, total, draft.turnsElapsed);
}

/**
 * The turn the garden starts giving vegetables, or null without a garden.
 * Compost from a Latrine & Showers brings it FACILITY_EFFECTS.latrine.gardenDaysSooner
 * days sooner (worked out each turn, so building one later still helps).
 */
export function gardenFirstHarvestTurn(state: Pick<GameState, 'base'>): number | null {
  if (!hasFacility(state, 'garden')) return null;
  const built = state.base.builtAtTurn.garden ?? 0;
  const days =
    FACILITY_EFFECTS.garden.firstHarvestAfterDays -
    (hasFacility(state, 'latrine') ? FACILITY_EFFECTS.latrine.gardenDaysSooner : 0);
  return built + Math.max(0, days) * TURNS_PER_DAY;
}

/**
 * How many whole vegetables a garden of `level` gives on `turn`:
 * cropsPer100Turns[level − 1] for every 100 turns, evenly spread (the
 * difference between running totals, so a level change mid-run just changes
 * the pace). Integer arithmetic, so no rounding drift.
 */
export function gardenCropsThisTurn(level: number, turn: number): number {
  const rates = FACILITY_EFFECTS.garden.cropsPer100Turns;
  const rate = rates[Math.min(Math.max(level, 1), rates.length) - 1] ?? 0;
  return Math.floor((rate * (turn + 1)) / 100) - Math.floor((rate * turn) / 100);
}

/** About how many vegetables a garden of `level` gives a day, for the UI (e.g. 0.8, 2, 3.2). */
export function gardenCropsPerDay(level: number): number {
  const rates = FACILITY_EFFECTS.garden.cropsPer100Turns;
  const rate = rates[Math.min(Math.max(level, 1), rates.length) - 1] ?? 0;
  return Math.round(((rate * TURNS_PER_DAY) / 100) * 10) / 10;
}

/**
 * Turn phase: a garden that's been growing long enough adds
 * the vegetables gardenCropsThisTurn gives (a few a day by level) to base
 * storage (picked from the turn stream, so only once a garden is ready), as
 * long as storage has room for them.
 */
export function growGarden(draft: GameState, rng: Rng): void {
  const first = gardenFirstHarvestTurn(draft);
  if (first === null || draft.turnsElapsed < first) return;
  const { crops } = FACILITY_EFFECTS.garden;
  const grown = gardenCropsThisTurn(facilityLevel(draft, 'garden'), draft.turnsElapsed);
  const picked = Array.from({ length: grown }, () => rng.pick(crops));
  // Green Thumb: someone at the base with the knack may coax out one more (own stream, so
  // runs without the trait roll exactly as before).
  const knack = Math.max(
    0,
    ...draft.humans
      .filter((h) => whereabouts(draft, [], h.id).type === 'base')
      .map((h) => traitMod(h, 'gardenChance')),
  );
  if (knack > 0) {
    const extra = createRng(deriveSeed(draft.seed, `${STREAMS.garden}/turn${draft.turnsElapsed}`));
    if (extra.int(0, 99) < knack) picked.push(extra.pick(crops));
  }
  // A cold snap stops the Garden, and heat halves it; the rolls above are made either way.
  if (!gardenGrowsNow(draft)) picked.length = 0;
  for (const item of picked) {
    // Rolled either way (so a full store doesn't shift later rolls), kept only if it fits.
    if (!fitsInStorage(draft, item, 1)) continue;
    draft.baseInventory = addItem(draft.baseInventory, item, 1, draft.turnsElapsed);
  }
  // Logged once, at the first harvest: every turn after would flood the log.
  if (draft.turnsElapsed === first) {
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `The garden is ready to harvest${picked.length > 0 ? `: ${picked.map((i) => ITEMS[i].name).join(', ')}` : ''}. It will give about ${gardenCropsPerDay(facilityLevel(draft, 'garden'))} vegetables a day from now on (more for each level).`,
    });
  }
}
