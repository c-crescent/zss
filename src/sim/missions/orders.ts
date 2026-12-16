import { BASE, FACILITIES, MISSION_KINDS, type MissionKindId } from '@/content';
import { tooHeavyToTravel, type HumanId } from '../humans';
import { isDepleted, type LocationId } from '../locations';
import type { GameState } from '../state';
import type { MissionOrder } from './mission';
import { gameOverBlock } from '../gameOver';
import { tooSickReason } from '../infection';

/**
 * Rules for setting up missions, and pure helpers to edit the list of
 * orders the player is putting together this turn.
 */

/** Survivors currently away on a mission. */
export function humansOnMissions(state: Pick<GameState, 'missions'>): Set<HumanId> {
  return new Set(state.missions.flatMap((m) => m.humanIds));
}

/**
 * Whether a mission of this kind can be sent to this location at all.
 * Returns a reason it can't, or null if it can.
 */
export function canSendMission(
  state: Pick<GameState, 'humans' | 'locations' | 'missions' | 'story'>,
  locationId: LocationId,
  kind: MissionKindId,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!MISSION_KINDS[kind].available) return `${MISSION_KINDS[kind].name} is not available yet.`;
  if (locationId === BASE.id) return 'Survivors are already at the base.';
  const location = state.locations.find((l) => l.id === locationId);
  if (!location) return 'That location no longer exists.';
  // Picked clean: nothing to scout or visit for. (A trip already there carries on.)
  if (isDepleted(location)) return `There is nothing left at ${location.name}.`;
  if (kind === 'scout') {
    if (location.scouted) return `${location.name} has already been scouted.`;
    if (state.missions.some((m) => m.locationId === locationId && m.kind === 'scout')) {
      return `${location.name} is already being scouted.`;
    }
  }
  if (kind === 'visit') {
    // Once a trip is under way, nobody else can be sent to join it.
    if (state.missions.some((m) => m.locationId === locationId && m.kind === 'visit')) {
      return `A trip to ${location.name} is already under way.`;
    }
  }
  return null;
}

/** Survivors assigned to this mission slot this turn. */
export function assignedTo(
  orders: readonly MissionOrder[],
  locationId: LocationId,
  kind: MissionKindId,
): HumanId[] {
  return orders.find((o) => o.locationId === locationId && o.kind === kind)?.humanIds ?? [];
}

/** True when a mission slot already has as many survivors as it can take. */
export function isSlotFull(
  orders: readonly MissionOrder[],
  locationId: LocationId,
  kind: MissionKindId,
): boolean {
  const max = MISSION_KINDS[kind].maxSurvivors;
  return max !== null && assignedTo(orders, locationId, kind).length >= max;
}

/**
 * Whether a survivor can be assigned to a mission order. They may already be
 * assigned to another order this turn (assigning moves them). `orders` are
 * this turn's orders, to check the slot isn't full.
 */
export function canAssign(
  state: Pick<GameState, 'humans' | 'locations' | 'missions' | 'base' | 'turnsElapsed' | 'story'>,
  humanId: HumanId,
  locationId: LocationId,
  kind: MissionKindId,
  orders: readonly MissionOrder[] = [],
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const sick = tooSickReason(human, state.turnsElapsed);
  if (sick) return sick;
  if (humansOnMissions(state).has(humanId)) {
    return `${human.info.firstName} is away on a mission.`;
  }
  const building = state.base.construction.find((c) => c.builderId === humanId);
  if (building) {
    const verb = building.demolish ? 'demolishing' : building.repair ? 'repairing' : 'building';
    return `${human.info.firstName} is ${verb} the ${FACILITIES[building.facility].name}.`;
  }
  if (state.base.cooking?.cookId === humanId) return `${human.info.firstName} is cooking.`;
  if (state.base.crafting?.crafterId === humanId) return `${human.info.firstName} is crafting.`;
  if (state.base.traineeId === humanId) return `${human.info.firstName} is training.`;
  const heavy = tooHeavyToTravel(human);
  if (heavy) return heavy;
  const blocked = canSendMission(state, locationId, kind);
  if (blocked) return blocked;
  const others = assignedTo(orders, locationId, kind).filter((id) => id !== humanId);
  const max = MISSION_KINDS[kind].maxSurvivors;
  if (max !== null && others.length >= max) {
    return `Only ${max} survivor${max === 1 ? '' : 's'} can ${MISSION_KINDS[kind].name.toLowerCase()} a location.`;
  }
  return null;
}

/** Orders with `humanId` assigned to `kind` at `locationId` (moved from any other order). */
export function assignToOrders(
  orders: readonly MissionOrder[],
  humanId: HumanId,
  locationId: LocationId,
  kind: MissionKindId,
): MissionOrder[] {
  const without = unassignFromOrders(orders, humanId);
  const existing = without.find((o) => o.locationId === locationId && o.kind === kind);
  if (existing) {
    return without.map((o) => (o === existing ? { ...o, humanIds: [...o.humanIds, humanId] } : o));
  }
  return [...without, { kind, locationId, humanIds: [humanId] }];
}

/** Orders with `humanId` removed. Orders left with nobody are dropped. */
export function unassignFromOrders(
  orders: readonly MissionOrder[],
  humanId: HumanId,
): MissionOrder[] {
  return orders
    .map((o) => ({ ...o, humanIds: o.humanIds.filter((id) => id !== humanId) }))
    .filter((o) => o.humanIds.length > 0);
}

/** The order a survivor is assigned to this turn, if any. */
export function orderFor(
  orders: readonly MissionOrder[],
  humanId: HumanId,
): MissionOrder | undefined {
  return orders.find((o) => o.humanIds.includes(humanId));
}
