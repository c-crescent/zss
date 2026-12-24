import {
  BASE,
  BASE_RULES,
  type ConstructionMaterial,
  type FacilityId,
  type ItemId,
} from '@/content';
import type { HumanId } from '../humans';

/**
 * The base's own properties. (Items stored at the base are kept separately,
 * in GameState.baseInventory.)
 */
export interface BaseState {
  /** The base's name, chosen by the player (see renameBase()). */
  name: string;
  /** How many survivors can live here at once. */
  survivorSlots: number;
  /**
   * The Static Defence's points left: the base's own fortification, up to
   * 100 per Static Defence level (staticDefenceMax), worn down by attacks and
   * restored by repairing. The total the base defends with also counts
   * survivors at the base: see totalFortification().
   */
  staticDefence: number;
  /** Facilities that are finished, in the order they were completed. */
  facilities: FacilityId[];
  /** When each finished facility was completed (GameState.turnsElapsed; 0 for ones a run starts with). */
  builtAtTurn: Partial<Record<FacilityId, number>>;
  /** Each finished facility's level: 1 when built, more once upgraded (see FacilityDef.maxLevel). */
  levels: Partial<Record<FacilityId, number>>;
  /** Facilities being built. */
  construction: Construction[];
  /** The meal being cooked this turn, or null (see cooking.ts). */
  cooking: CookingJob | null;
  /** What's being crafted at the Workshop, or null (see crafting.ts). */
  crafting: CraftingJob | null;
  /** The one survivor training at the Training Area (a standing job), or null (see training.ts). */
  traineeId: HumanId | null;
  /** The Generator's switch and fuel (see generator.ts); kept even before it's built. */
  generator: GeneratorState;
  /** The turn each survivor last took a hot shower (Latrine & Showers level 2, see takeShowers). */
  showeredAtTurn: Record<HumanId, number>;
}

/** The Generator: switched on or off by the player, and turns of fuel left in it. */
export interface GeneratorState {
  on: boolean;
  /** Turns it can still run: each fuel item fed in adds its worth; each turn running uses 1. */
  fuelTurns: number;
}

/** One survivor cooking a meal this turn (alongside anything else they do), from these ingredients in base storage. */
export interface CookingJob {
  cookId: HumanId;
  /** 1 to COOKING_RULES.maxIngredients food items (the same one twice uses 2). */
  ingredients: ItemId[];
}

/** One item being crafted at the Workshop (see crafting.ts). */
export interface CraftingJob {
  /** The survivor crafting it, or null once they're gone (no progress until someone takes over). */
  crafterId: HumanId | null;
  item: ItemId;
  /** Turns of work done so far; how many are needed depends on the crafter (craftTime()). */
  workDone: number;
  /** Materials used to start it: given back to base storage if it's cancelled. */
  spent: Partial<Record<ConstructionMaterial, number>>;
}

export interface Construction {
  facility: FacilityId;
  /** The level it reaches when finished: 1 for a new facility, higher for an upgrade. */
  toLevel: number;
  /** The one survivor building it, or null (no progress until someone is assigned). */
  builderId: HumanId | null;
  /** Turns of work done so far. How many are needed depends on the builder; see buildTime(). */
  workDone: number;
  /** Materials used to start it: given back to the base if it's cancelled. */
  spent: Partial<Record<ConstructionMaterial, number>>;
  /**
   * True for repairing the Static Defence instead of building or upgrading
   * (then `toLevel` is its current level, `workDone` stays 0 and `spent` is
   * empty: materials are used turn by turn). Missing otherwise.
   */
  repair?: true;
  /**
   * True for demolishing a built facility (see demolition.ts): `toLevel` is
   * its current level and `spent` is empty; finished, the facility is gone
   * and part of its materials come back. Missing otherwise.
   */
  demolish?: true;
}

/** The base at the start of a new run. */
export function newBase(): BaseState {
  return {
    name: BASE.name,
    survivorSlots: BASE_RULES.startingSurvivorSlots,
    staticDefence: 0,
    facilities: [],
    builtAtTurn: {},
    levels: {},
    construction: [],
    cooking: null,
    crafting: null,
    traineeId: null,
    generator: { on: true, fuelTurns: 0 },
    showeredAtTurn: {},
  };
}
