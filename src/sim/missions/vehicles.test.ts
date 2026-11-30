import type { ItemId } from '@/content';
import type { InventoryStack } from '../humans';
import { leaveLocation } from '../encounters';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { missionProgress } from './schedule';
import { drivingCheck, wearVehicles } from './vehicles';

/** Survivors carrying this inventory. */
const driver = (inventory: InventoryStack[]) => {
  const human = newGame('DRIVERS').humans[0];
  if (!human) throw new Error('no human');
  return {
    ...human,
    inventory,
  };
};

const vehicle = (item: ItemId, durability: number): InventoryStack => ({
  item,
  quantity: 1,
  durability,
});

/** A game whose first location is `distance` away, with these inventories for h1–h3. */
function setup(distance: number, inventories: Record<string, InventoryStack[]>): GameState {
  const game = newGame('VEHICLES');
  return {
    ...game,
    // No horde, so nothing interrupts the trips.
    locations: game.locations.map((l, i) =>
      i === 0 ? { ...l, distance, hidden: { ...l.hidden, zombies: 'none', npc: null } } : l,
    ),
    humans: game.humans.map((h) => ({ ...h, inventory: inventories[h.id] ?? [] })),
  };
}
const locationOf = (g: GameState) => g.locations[0]?.id ?? '';
const send = (g: GameState, kind: 'scout' | 'visit', humanIds: string[]) =>
  resolveTurn(g, [{ kind, locationId: locationOf(g), humanIds }]);
const durabilityOf = (g: GameState, humanId: string) =>
  g.humans.find((h) => h.id === humanId)?.inventory[0]?.durability;
const progress = (g: GameState) => {
  const m = g.missions[0];
  if (!m) throw new Error('no mission');
  return missionProgress(m, g.locations[0]?.distance ?? 0, g.turnsElapsed);
};
/** Turns until the mission is over (everyone home), playing no-op turns. */
function turnsUntilHome(g: GameState): number {
  let n = 0;
  while (g.missions.length > 0 && n < 50) {
    g = resolveTurn(g);
    n++;
  }
  return n;
}

describe('driving check', () => {
  it('needs a vehicle, and at least 1 durability per person in total', () => {
    const walker = { inventory: [] };
    const driver = { inventory: [vehicle('familySedan', 120)] };
    expect(drivingCheck([walker, walker]).drives).toBe(false);
    expect(drivingCheck([driver, walker, walker, walker]).drives).toBe(true);
    const worn = { inventory: [vehicle('familySedan', 3)] };
    expect(drivingCheck([worn, walker, walker, walker])).toMatchObject({
      drives: false,
      durability: 3,
      needed: 4,
    });
    expect(drivingCheck([{ inventory: [vehicle('familySedan', 0)] }]).drives).toBe(false);
  });
});

describe('wear', () => {
  it('costs each vehicle 1, and each person without one 1 more from the highest', () => {
    const humans = [
      driver([vehicle('hatchback', 60)]),
      driver([vehicle('familySedan', 120)]),
      driver([]),
      driver([]),
    ];
    wearVehicles(humans);
    expect(humans[0]?.inventory[0]?.durability).toBe(59);
    expect(humans[1]?.inventory[0]?.durability).toBe(117); // 1 + 2 passengers
  });

  it('spreads passengers over vehicles once the highest catches up', () => {
    const humans = [
      driver([vehicle('hatchback', 10)]),
      driver([vehicle('familySedan', 11)]),
      driver([]),
      driver([]),
    ];
    wearVehicles(humans);
    // Own wear: bike 9, car 10. Passengers, highest first: car → 9, then a
    // tie (9, 9) goes to the first vehicle: bike → 8.
    expect(humans[0]?.inventory[0]?.durability).toBe(8);
    expect(humans[1]?.inventory[0]?.durability).toBe(9); // 4 lost in total: the group size
  });
});

describe('travelling by vehicle', () => {
  it('halves a visit’s travel each way (rounded up), wearing group-size durability per turn', () => {
    const on = setup(3, { h1: [vehicle('familySedan', 120)] });
    let g = send(on, 'visit', ['h1', 'h2']);
    expect(g.missions[0]?.outboundByVehicle).toBe(true);
    expect(durabilityOf(g, 'h1')).toBe(118); // 2 a turn: one per person
    g = resolveTurn(g);
    expect(progress(g).phase).toBe('onSite'); // 2 turns instead of 3
    expect(durabilityOf(g, 'h1')).toBe(116);

    g = leaveLocation(g, locationOf(g));
    expect(g.missions[0]?.returnByVehicle).toBe(true);
    expect(turnsUntilHome(g)).toBe(2);
  });

  it('walks, with no wear, when durability is below the group size', () => {
    const on = setup(3, { h1: [vehicle('familySedan', 2)] });
    let g = send(on, 'visit', ['h1', 'h2', 'h3']);
    expect(g.missions[0]?.outboundByVehicle).toBe(false);
    expect(durabilityOf(g, 'h1')).toBe(2);
    g = resolveTurn(resolveTurn(g));
    expect(progress(g).phase).toBe('onSite'); // the full 3 turns
  });

  it('a scout with a vehicle is quicker too, deciding the trip back when it starts', () => {
    const walking = setup(5, {});
    const driving = setup(5, { h1: [vehicle('muscleCar', 80)] });
    const walkTurns = turnsUntilHome(send(walking, 'scout', ['h1'])) + 1;
    const g = send(driving, 'scout', ['h1']);
    const driveTurns = turnsUntilHome(g) + 1;
    expect(walkTurns).toBe(4 + 1 + 4);
    expect(driveTurns).toBe(2 + 1 + 2);
  });

  it('walks home if the vehicles wore out on the way there', () => {
    const on = setup(3, { h1: [vehicle('familySedan', 20)] });
    let g = resolveTurn(send(on, 'visit', ['h1', 'h2']));
    expect(progress(g).phase).toBe('onSite');
    // Worn down to less than the group needs (2) before heading home.
    g = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: [vehicle('familySedan', 1)] } : h,
      ),
    };
    g = leaveLocation(g, locationOf(g));
    expect(g.missions[0]?.returnByVehicle).toBe(false);
    expect(turnsUntilHome(g)).toBe(3);
  });
});
