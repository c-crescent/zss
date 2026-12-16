import { FACILITY_EFFECTS, LOCATION_RULES, type StartingPackageId } from '@/content';
import { newBase, rollStartingPackage, startingBaseInventory } from './base';
import { addStack, fullName, recruitCandidates, startingGroup, type Human } from './humans';
import { startingLocations } from './locations';
import { deriveSeed, normalizeSeed, STREAMS } from './seed';
import type { GameState } from './state';
import { newStory } from './story';
import { noWeather } from './weather';

/**
 * Starts a new run with the survivors the player recruited (`picks`, from
 * recruitCandidates(seed)) and the starting package they chose (one of
 * startingPackageOffer(seed)). Without picks the group is the first
 * candidate of each round; without a package the base has only its own
 * supplies. The same seed, picks and package always give the same state.
 *
 * Survivors keep their starting kit (a weapon, medicine and food; see
 * generateHuman); the base gets its own starting supplies plus the package.
 */
export function newGame(
  seedInput: string,
  picks?: readonly Human[],
  startingPackage?: StartingPackageId,
): GameState {
  const seed = normalizeSeed(seedInput);
  const recruits =
    picks ?? recruitCandidates(seed).flatMap((round) => (round[0] ? [round[0]] : []));
  let baseInventory = startingBaseInventory(seed);
  const pkg = startingPackage
    ? rollStartingPackage(
        seed,
        startingPackage,
        baseInventory.map((s) => s.item),
        new Set(recruits.map(fullName)),
      )
    : null;

  // Extra survivors join after the recruits, so they get the next h-ids.
  const humans = startingGroup(seed, [...recruits, ...(pkg?.survivors ?? [])]);
  for (const stack of pkg?.items ?? []) baseInventory = addStack(baseInventory, stack);
  const base = newBase();
  base.facilities = [...(pkg?.facilities ?? [])];
  base.builtAtTurn = Object.fromEntries(base.facilities.map((f) => [f, 0]));
  base.levels = { ...(pkg?.levels ?? {}) };
  // A Static Defence from a package stands at full strength for its level.
  base.staticDefence =
    (base.levels.staticDefence ?? 0) * FACILITY_EFFECTS.staticDefence.pointsPerLevel;

  return {
    seed,
    rng: deriveSeed(seed, STREAMS.turns),
    turnsElapsed: 0,
    humans,
    base,
    baseInventory,
    locations: startingLocations(seed, { humans, locations: [] }),
    locationsMade: LOCATION_RULES.count,
    missions: [],
    log: [],
    journal: [],
    fallen: [],
    caravan: null,
    baseAttacks: [],
    radioRecruit: null,
    thumbnails: [],
    weather: noWeather(),
    warnedUntilTurn: 0,
    uniquesLooted: [],
    story: newStory(),
    upgradedFrom: null,
  };
}
