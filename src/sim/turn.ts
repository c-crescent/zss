import { produce } from 'immer';
import {
  advanceConstruction,
  advanceDemolition,
  advanceCrafting,
  cookMeals,
  drawWater,
  growGarden,
  parkReturningVehicles,
  repairStaticDefence,
  radioCall,
  runGenerator,
  finishTraining,
  takeShowers,
} from './base';
import { bondTogether } from './bonds';
import { advanceInfections } from './infection';
import { removeDead } from './deaths';
import { resolveEncounters, type Tactics } from './encounters';
import { attackAt, runEvents } from './events';
import { refreshLocations } from './locations';
import {
  activitiesNow,
  applyNeeds,
  type Activity,
  lookAfterThemselves,
  coldHardship,
  stressFromLowNeeds,
} from './needs';
import { advanceMissions, driveVehicles, startMissions, type MissionOrder } from './missions';
import { withRest } from './rest';
import { createRng } from './rng';
import { selfRepairWeapons } from './selfRepair';
import { spoilFood } from './spoilage';
import { advanceStory } from './story';
import { advanceStoryEvents } from './storyEvents';
import { runWeather } from './weather';
import { lightningStrikes } from './weatherEffects';
import type { HumanId } from './humans';
import type { GameState } from './state';

/** The survivors resting this turn. */
const restingIn = (activities: Readonly<Record<HumanId, Activity>>): Set<HumanId> =>
  new Set(
    Object.entries(activities)
      .filter(([, a]) => a === 'resting')
      .map(([id]) => id),
  );

/**
 * Advances the game by one turn (one time slot). This is the heart of the
 * simulation.
 *
 * Pure function: same input → same output, no side effects. The input state
 * is never modified (Immer gives us a draft to mutate and returns a copy).
 *
 * `orders` are the missions the player set up during this turn, and
 * `tactics` what each group facing a horde does (fight, the default, or flee),
 * and `rests` the survivors ordered to rest this turn (see rest.ts).
 *
 * Each game system runs as a small named phase, in the fixed order below.
 */
export function resolveTurn(
  state: GameState,
  orders: readonly MissionOrder[] = [],
  tactics: Tactics = {},
  rests: readonly HumanId[] = [],
): GameState {
  return produce(state, (draft) => {
    const rng = createRng(draft.rng);

    // 1. This turn
    startMissions(draft, orders);
    driveVehicles(draft); // decide trips home starting now; driving wears vehicles
    const activities = withRest(draft, activitiesNow(draft), rests); // what everyone does this turn
    resolveEncounters(draft, rng, tactics);
    parkReturningVehicles(draft, advanceMissions(draft)); // vehicles that won't fit are left behind
    advanceConstruction(draft);
    advanceDemolition(draft); // a finished demolition frees its slot and gives materials back
    repairStaticDefence(draft); // a builder at home patches up the Static Defence
    cookMeals(draft, rng); // the cook (busy or not) turns ingredients into meals
    advanceCrafting(draft); // a turn's work at the Workshop; maybe a finished item
    growGarden(draft, rng); // a ready garden gives a vegetable
    drawWater(draft); // a well gives a water bottle
    // A powered radio tower may bring a survivor (not while the base is under attack).
    radioCall(draft, attackAt(draft.seed, draft.turnsElapsed));
    runGenerator(draft); // a running generator burns a turn of fuel
    applyNeeds(draft, activities);
    coldHardship(draft); // an unpowered base in a cold snap: stress and exposure
    lightningStrikes(draft); // lightning in a storm, for anyone away from the base
    takeShowers(draft, restingIn(activities)); // hot showers ease trauma (Latrine & Showers level 2)
    const trainee = draft.base.traineeId;
    finishTraining(draft, rng, trainee !== null && activities[trainee] === 'training'); // maybe +1 attribute
    lookAfterThemselves(draft); // eat, drink, use medicine before it's too late
    stressFromLowNeeds(draft);
    removeDead(draft); // the dead are found first, then removed; grief can't kill until next turn
    advanceInfections(draft); // countdowns, fevers, and the exile of those who turn (after deaths: grief from an exile waits too)
    bondTogether(draft); // time together brings people closer
    selfRepairWeapons(draft); // self-mending weapons get durability back

    // 2. The clock moves on
    draft.rng = rng.state();
    draft.turnsElapsed += 1;

    // 3. Start of the next turn
    spoilFood(draft);
    refreshLocations(draft); // empty or long-untouched locations make way for new ones
    runWeather(draft); // weather ends or begins (before the watchtower looks out)
    runEvents(draft); // caravans, horde attacks and raids arriving now
    advanceStoryEvents(draft); // a scene with a choice, between the milestones
    advanceStory(draft); // a milestone's story, and the win, for those still alive
  });
}
