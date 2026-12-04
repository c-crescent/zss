import { itemDef, VEHICLE_RULES } from '@/content';
import type { Human, InventoryStack } from '../humans';
import type { GameState } from '../state';
import type { Mission } from './mission';
import { missionProgress } from './schedule';
import { canDriveNow, extraVehicleWear } from '../weather';

/**
 * Travelling by vehicle (numbers in VEHICLE_RULES, src/content/missions.ts).
 * Each leg of a trip (there, back) is decided as it starts: the group drives
 * if someone has a vehicle and their vehicles' total durability is at least
 * the group size. A driven leg takes half the travel turns (rounded up).
 * Every turn of it, each vehicle loses 1 durability, and 1 more is lost for
 * each person without a vehicle, from whichever vehicle has the most then:
 * the group loses as much durability per turn as it has people.
 */

/** A survivor's vehicle stack that can still be driven (durability above 0), if any. */
export function usableVehicle(human: Pick<Human, 'inventory'>): InventoryStack | undefined {
  return human.inventory.find(
    (s) => itemDef(s.item).category === 'vehicle' && vehicleDurability(s) > 0,
  );
}

function vehicleDurability(stack: InventoryStack): number {
  const def = itemDef(stack.item);
  return stack.durability ?? (def.category === 'vehicle' ? def.durability : 0);
}

export interface DrivingCheck {
  /** True if the group drives. */
  drives: boolean;
  /** Vehicles in the group that can be driven. */
  vehicles: number;
  /** Their durability, added up. */
  durability: number;
  /** Durability needed: one per person. */
  needed: number;
}

/** Whether a group (alive members) would drive a leg starting now, and why. */
export function drivingCheck(
  party: readonly Pick<Human, 'inventory'>[],
  weather?: Pick<GameState, 'weather' | 'turnsElapsed'>,
): DrivingCheck {
  const stacks = party.flatMap((h) => {
    const v = usableVehicle(h);
    return v ? [v] : [];
  });
  const durability = stacks.reduce((n, s) => n + vehicleDurability(s), 0);
  const needed = party.length * VEHICLE_RULES.wearPerVehicle;
  return {
    drives: stacks.length > 0 && durability >= needed && (!weather || canDriveNow(weather)),
    vehicles: stacks.length,
    durability,
    needed,
  };
}

/**
 * One turn of driving: wears the group's vehicles (mutates the drafts).
 * Each vehicle loses 1 (its owner's share); each passenger's 1 comes off the
 * vehicle with the most durability at that moment. Owners are worn first.
 */
export function wearVehicles(party: Pick<Human, 'inventory'>[], extraWear = 0): void {
  const vehicles = party.flatMap((h) => {
    const v = usableVehicle(h);
    return v ? [v] : [];
  });
  if (vehicles.length === 0) return;
  const wear = (stack: InventoryStack) => {
    stack.durability = Math.max(0, vehicleDurability(stack) - 1);
  };
  for (const v of vehicles) {
    for (let i = 0; i < VEHICLE_RULES.wearPerVehicle + extraWear; i++) wear(v);
  }
  const passengers = party.length - vehicles.length;
  for (let i = 0; i < passengers * VEHICLE_RULES.wearPerPassenger; i++) {
    // Highest durability first (the first such vehicle, on a tie).
    const most = vehicles.reduce((a, b) => (vehicleDurability(b) > vehicleDurability(a) ? b : a));
    if (vehicleDurability(most) === 0) break;
    wear(most);
  }
}

const partyOf = (draft: GameState, mission: Mission): Human[] =>
  mission.humanIds
    .map((id) => draft.humans.find((h) => h.id === id))
    .filter((h): h is Human => h !== undefined);

/** Decides whether a mission's trip back is driven (call as the trip back starts). */
export function planReturn(draft: GameState, mission: Mission): void {
  mission.returnByVehicle = drivingCheck(partyOf(draft, mission), draft).drives;
}

/**
 * Turn phase, after missions start and before anything else happens: any
 * trip back starting now is decided (drive or walk), then every group on a
 * driven leg this turn wears its vehicles.
 */
export function driveVehicles(draft: GameState): void {
  for (const mission of draft.missions) {
    const location = draft.locations.find((l) => l.id === mission.locationId);
    if (!location) continue;
    let { phase } = missionProgress(mission, location.distance, draft.turnsElapsed);
    if (phase === 'return' && mission.returnByVehicle === undefined) {
      planReturn(draft, mission);
      ({ phase } = missionProgress(mission, location.distance, draft.turnsElapsed));
    }
    const driving =
      (phase === 'outbound' && mission.outboundByVehicle) ||
      (phase === 'return' && mission.returnByVehicle);
    if (driving) wearVehicles(partyOf(draft, mission), extraVehicleWear(draft));
  }
}
