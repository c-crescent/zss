import { produce } from 'immer';
import { FACILITY_EFFECTS, ITEMS, WEATHER_RULES } from '@/content';
import { gameOverBlock } from '../gameOver';
import { countItem, removeItem } from '../humans';
import { addLog } from '../log';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { humansAtBase } from '../transfer';
import { facilityLevel } from './building';
import { hasFacility } from './facilityEffects';
import { isWeather } from '../weather';

/**
 * The Generator (numbers in FACILITY_EFFECTS.generator). Once built it
 * supplies electricity to the whole base while it runs: switched on
 * (base.generator.on) with fuel left (base.generator.fuelTurns). Feeding it
 * a Gas Can (instant; from base storage first, then survivors at the base)
 * adds `daysPerFuel` days of running; fuel can't be taken back out. Each
 * turn it runs uses a turn of fuel (runGenerator phase); switched off it
 * uses none. While there's electricity, floodlights help the defenders
 * (floodlightFight).
 */

const RULES = FACILITY_EFFECTS.generator;

/** Turns of running one fuel item gives, more from the efficient engine (level 2). */
export function turnsPerFuel(state: Pick<GameState, 'base'>): number {
  const efficient = facilityLevel(state, 'generator') >= RULES.efficientLevel;
  return (efficient ? RULES.efficientDaysPerFuel : RULES.daysPerFuel) * TURNS_PER_DAY;
}

/**
 * Whether the base has electricity: a built Generator, switched on, with fuel,
 * and no storm (lightning knocks the power out until it passes).
 */
export function hasElectricity(
  state: Pick<GameState, 'base' | 'weather' | 'turnsElapsed'>,
): boolean {
  return generatorStatus(state) === 'running' && !isWeather(state, 'storm');
}

/** What the floodlights add to the defenders' fight in an attack: only with the power on. */
export function floodlightFight(
  state: Pick<GameState, 'base' | 'weather' | 'turnsElapsed'>,
): number {
  return hasElectricity(state) ? RULES.floodlightFight : 0;
}

/** Where the Generator stands: not built, switched off, out of fuel, or running (powering the base). */
export type GeneratorStatus = 'none' | 'off' | 'empty' | 'running';

export function generatorStatus(state: Pick<GameState, 'base'>): GeneratorStatus {
  if (!hasFacility(state, 'generator')) return 'none';
  if (!state.base.generator.on) return 'off';
  return state.base.generator.fuelTurns > 0 ? 'running' : 'empty';
}

/** Fuel items at the base: in storage, and carried by survivors there. */
export function fuelAtBase(state: GameState): number {
  return (
    countItem(state.baseInventory, RULES.fuelItem) +
    humansAtBase(state).reduce((n, h) => n + countItem(h.inventory, RULES.fuelItem), 0)
  );
}

/** Why `quantity` fuel can't be fed into the Generator now, or null if it can. */
export function canFuelGenerator(state: GameState, quantity = 1): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!hasFacility(state, 'generator')) return 'Build a Generator first.';
  if (!Number.isInteger(quantity) || quantity < 1) return 'Choose how many to put in.';
  const have = fuelAtBase(state);
  if (have < quantity) {
    const name = ITEMS[RULES.fuelItem].name;
    return have === 0 ? `No ${name} at the base.` : `Only ${have} ${name} at the base.`;
  }
  return null;
}

/** Feeds `quantity` fuel into the Generator (instant; it can't be taken back out). */
export function fuelGenerator(state: GameState, quantity = 1): GameState {
  if (canFuelGenerator(state, quantity)) return state;
  const atBase = new Set(humansAtBase(state).map((h) => h.id));
  return produce(state, (draft) => {
    let left = quantity;
    const fromBase = Math.min(left, countItem(draft.baseInventory, RULES.fuelItem));
    draft.baseInventory = removeItem(draft.baseInventory, RULES.fuelItem, fromBase);
    left -= fromBase;
    for (const human of draft.humans) {
      if (left <= 0) break;
      if (!atBase.has(human.id)) continue;
      const fromHuman = Math.min(left, countItem(human.inventory, RULES.fuelItem));
      human.inventory = removeItem(human.inventory, RULES.fuelItem, fromHuman);
      left -= fromHuman;
    }
    draft.base.generator.fuelTurns += quantity * turnsPerFuel(draft);
  });
}

/** Why the Generator can't be switched now, or null if it can. */
export function canSwitchGenerator(state: GameState): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  return hasFacility(state, 'generator') ? null : 'Build a Generator first.';
}

/** Switches the Generator on or off (instant). Off, it keeps its fuel. */
export function setGeneratorOn(state: GameState, on: boolean): GameState {
  if (canSwitchGenerator(state) || state.base.generator.on === on) return state;
  return produce(state, (draft) => {
    draft.base.generator.on = on;
  });
}

/**
 * Turn phase: a built Generator that's switched on with fuel uses a turn of
 * it. Running dry is logged.
 */
export function runGenerator(draft: GameState): void {
  if (!hasElectricity(draft)) return;
  // Heating in a cold snap burns an extra turn of fuel every other turn (1.5× as much).
  const heating =
    isWeather(draft, 'coldSnap') && draft.turnsElapsed % WEATHER_RULES.coldFuelExtraEveryTurns === 0
      ? 1
      : 0;
  draft.base.generator.fuelTurns = Math.max(0, draft.base.generator.fuelTurns - 1 - heating);
  if (draft.base.generator.fuelTurns === 0) {
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: 'The Generator has run out of fuel: the base has no electricity.',
    });
  }
}
