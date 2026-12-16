/**
 * Finds the sample save for the current build (docs/save-migrations.md):
 * a mid-game state from a Balanced bot run with the systems that matter for
 * migrations in use, so upgrading it later exercises more than an empty base.
 * Used by `npm run save-sample`; the save tests check every committed sample
 * with `missingSampleFeatures`.
 */
import { FACILITY_IDS } from '@/content';
import { canBuild, startBuilding } from '../base';
import { addItem } from '../humans';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import type { GameState } from '../state';
import { balancedBot } from './balanced';
import { playTurns } from './run';

/** What a sample save must hold. The bot never runs a Workshop crafting job, so that one isn't asked for. */
export const SAMPLE_FEATURES = {
  missions: (g: GameState) => g.missions.length > 0,
  infected: (g: GameState) => g.humans.some((h) => h.infection !== null),
  weather: (g: GameState) => g.weather.current !== null,
  construction: (g: GameState) => g.base.construction.length > 0,
  caravan: (g: GameState) => g.caravan !== null,
} satisfies Record<string, (g: GameState) => boolean>;

/** The features `game` lacks (empty if it would make a good sample). */
export function missingSampleFeatures(game: GameState): string[] {
  return Object.entries(SAMPLE_FEATURES)
    .filter(([, has]) => !has(game))
    .map(([name]) => name);
}

/**
 * The game with a build under way. The bots build little and wait for
 * materials, so a build in progress is rare; when none is, a player's own
 * action starts one with materials added to storage.
 */
function withConstruction(game: GameState): GameState | null {
  if (game.base.construction.length > 0) return game;
  let stocked = game;
  for (const m of ['wood', 'components', 'machineParts', 'electronicParts'] as const) {
    stocked = { ...stocked, baseInventory: addItem(stocked.baseInventory, m, 40) };
  }
  const id = FACILITY_IDS.find((f) => canBuild(stocked, f) === null);
  return id ? startBuilding(stocked, id) : null;
}

/** Searched from the start of week 2 (the first week is too quiet) to the end of this day. */
const FIRST_TURN = DAYS_PER_WEEK * TURNS_PER_DAY;
const LAST_TURN = 30 * TURNS_PER_DAY;

/**
 * The first game, over seeds SAMPLE-0, SAMPLE-1, ..., that has every sample
 * feature. Deterministic: the same build always finds the same game.
 */
export function findSampleGame(maxSeeds = 500): GameState {
  for (let i = 0; i < maxSeeds; i++) {
    for (const game of playTurns(`SAMPLE-${i}`, balancedBot, { maxTurns: LAST_TURN })) {
      if (game.turnsElapsed < FIRST_TURN) continue;
      const missing = missingSampleFeatures(game);
      if (missing.length === 0) return game;
      if (missing.length === 1 && missing[0] === 'construction') {
        const built = withConstruction(game);
        if (built) return built;
      }
    }
  }
  throw new Error(`No sample game found in ${maxSeeds} seeds; loosen SAMPLE_FEATURES.`);
}
