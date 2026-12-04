import { produce } from 'immer';
import { FACILITY_EFFECTS, ITEMS, SURVIVAL_RULES, WEATHER_RULES, type WeatherId } from '@/content';
import { drawWater, growGarden, hasElectricity, runGenerator } from './base';
import { alertChance, fleeTarget } from './encounters/chances';
import { countItem, type Human } from './humans';
import { coldHardship } from './needs';
import { drivingCheck, wearVehicles, whereabouts } from './missions';
import { newGame } from './newGame';
import { createRng } from './rng';
import { spoilFood } from './spoilage';
import type { GameState } from './state';
import { resolveTurn } from './turn';
import { warningTurns } from './weather';
import { lightningChance, lightningStrikes, unpoweredCold } from './weatherEffects';

/** A safe run (a huge Static Defence) in `kind` weather from now for a long while. */
function inWeather(kind: WeatherId | null, seed = 'FX'): GameState {
  const g = newGame(seed);
  const base = { ...g, base: { ...g.base, staticDefence: 1_000_000 } };
  if (!kind) return base;
  return {
    ...base,
    weather: {
      current: { kind, startedAtTurn: 0, endsAtTurn: 100_000 },
      lastKind: kind,
      lastEndedAtTurn: null,
    },
  };
}

/** With a running Generator and plenty of fuel. */
const withPower = (g: GameState, fuelTurns = 100): GameState => ({
  ...g,
  base: {
    ...g.base,
    facilities: [...g.base.facilities, 'generator'],
    generator: { on: true, fuelTurns },
  },
});

const withWell = (g: GameState): GameState => ({
  ...g,
  baseInventory: [],
  base: {
    ...g.base,
    facilities: [...g.base.facilities, 'well'],
    levels: { ...g.base.levels, well: 1 },
  },
});

const stat = (g: GameState, key: keyof Human['stats'], id = 'h1') =>
  g.humans.find((h) => h.id === id)?.stats[key] ?? 0;

/** Bottles a Well adds over `turns` turns of the weather (storage emptied each turn). */
function bottlesOver(kind: WeatherId | null, turns: number): number {
  let total = 0;
  for (let t = 0; t < turns; t++) {
    const g = { ...withWell(inWeather(kind)), turnsElapsed: t };
    total += countItem(produce(g, (d) => drawWater(d)).baseInventory, FACILITY_EFFECTS.well.item);
  }
  return total;
}

describe('rain: noise cover and the rain barrel', () => {
  it('takes 5 points off the chance of alerting a horde', () => {
    const g = inWeather(null);
    const dry = alertChance('many', g.humans, 0, { traits: [], weather: null }).result;
    const wet = alertChance('many', g.humans, 0, { traits: [], weather: 'rain' }).result;
    expect(dry - wet).toBeCloseTo(WEATHER_RULES.rainAlertReduction, 5);
  });

  it('gives a built Well a 25% chance a turn of one extra bottle', () => {
    const turns = 800;
    const dry = bottlesOver(null, turns);
    expect(dry).toBe(turns); // one a turn
    const extra = bottlesOver('rain', turns) - turns;
    expect(extra / turns).toBeGreaterThan(0.18);
    expect(extra / turns).toBeLessThan(0.32);
  });

  it('gives nothing without a Well', () => {
    const g = inWeather('rain');
    expect(produce(g, (d) => drawWater(d)).baseInventory).toEqual(g.baseInventory);
  });
});

describe('heat: spoilage, drought and sluggish rest', () => {
  it('spoils food one turn sooner every other turn, except in a cold store', () => {
    const food = (g: GameState): GameState => ({
      ...g,
      baseInventory: [{ item: 'freshApples', quantity: 1, expiresAtTurn: 100 }],
      humans: g.humans.map((h, i) =>
        i === 0
          ? { ...h, inventory: [{ item: 'freshApples', quantity: 1, expiresAtTurn: 100 }] }
          : h,
      ),
    });
    const expiry = (g: GameState) => [
      g.baseInventory[0]?.expiresAtTurn,
      g.humans[0]?.inventory.find((s) => s.item === 'freshApples')?.expiresAtTurn,
    ];
    const even = { ...food(inWeather('heatWave')), turnsElapsed: 10 };
    expect(expiry(produce(even, (d) => spoilFood(d)))).toEqual([99, 99]);
    const odd = { ...even, turnsElapsed: 11 };
    expect(expiry(produce(odd, (d) => spoilFood(d)))).toEqual([100, 100]);
    const clear = { ...food(inWeather(null)), turnsElapsed: 10 };
    expect(expiry(produce(clear, (d) => spoilFood(d)))).toEqual([100, 100]);
  });

  it('halves the Garden and takes 5 off a rest', () => {
    const garden = (g: GameState): GameState => ({
      ...g,
      baseInventory: [],
      base: {
        ...g.base,
        facilities: [...g.base.facilities, 'garden'],
        levels: { garden: 3 },
        builtAtTurn: { garden: 0 },
      },
    });
    const crops = (kind: WeatherId | null) => {
      let n = 0;
      for (let t = 200; t < 400; t++) {
        const g = { ...garden(inWeather(kind)), turnsElapsed: t };
        n += produce(g, (d) => growGarden(d, createRng(t))).baseInventory.reduce(
          (sum, s) => sum + s.quantity,
          0,
        );
      }
      return n;
    };
    const normal = crops(null);
    expect(normal).toBeGreaterThan(100);
    expect(Math.abs(crops('heatWave') - normal / 2)).toBeLessThanOrEqual(2);
    expect(crops('coldSnap')).toBe(0);

    const rest = (g: GameState) => {
      const tired = {
        ...g,
        humans: g.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 10 } })),
      };
      return stat(resolveTurn(tired, [], {}, ['h1']), 'stamina') - 10;
    };
    expect(rest(inWeather(null)) - rest(inWeather('heatWave'))).toBe(
      WEATHER_RULES.heatRestStaminaLoss,
    );
  });
});

describe('cold snap', () => {
  it('makes everyone lose 1 more hunger a turn', () => {
    const cold = inWeather('coldSnap');
    const mild = inWeather(null);
    expect(stat(cold, 'hunger') - stat(resolveTurn(cold), 'hunger')).toBe(
      stat(mild, 'hunger') - stat(resolveTurn(mild), 'hunger') + WEATHER_RULES.coldExtraHunger,
    );
  });

  it('keeps stored food from spoiling', () => {
    const g = {
      ...inWeather('coldSnap'),
      turnsElapsed: 10,
      baseInventory: [{ item: 'freshApples' as const, quantity: 1, expiresAtTurn: 100 }],
    };
    expect(produce(g, (d) => spoilFood(d)).baseInventory[0]?.expiresAtTurn).toBe(101);
  });

  it('adds 10 to the flee target', () => {
    const g = inWeather(null);
    const plain = fleeTarget(g.humans, 0, { traits: [], weather: null }).result;
    const cold = fleeTarget(g.humans, 0, { traits: [], weather: 'coldSnap' }).result;
    expect(cold - plain).toBe(WEATHER_RULES.coldFleeBonus);
  });

  it('burns 1.5 times the fuel while the Generator runs', () => {
    let g = withPower(inWeather('coldSnap'), 100);
    for (let t = 0; t < 10; t++) g = produce({ ...g, turnsElapsed: t }, (d) => runGenerator(d));
    expect(g.base.generator.fuelTurns).toBe(85);
    let calm = withPower(inWeather(null), 100);
    for (let t = 0; t < 10; t++)
      calm = produce({ ...calm, turnsElapsed: t }, (d) => runGenerator(d));
    expect(calm.base.generator.fuelTurns).toBe(90);
  });

  it('is only hard without power: half the rest, stress, and exposure to the tired', () => {
    const tired = (g: GameState): GameState => ({
      ...g,
      humans: g.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 10, stress: 0 } })),
    });
    const cold = tired(inWeather('coldSnap'));
    expect(unpoweredCold(cold)).toBe(true);
    const after = produce(cold, (d) => coldHardship(d));
    const lostHealth = stat(cold, 'health') - stat(after, 'health');
    expect(lostHealth).toBe(WEATHER_RULES.coldExposureHealth);
    expect(stat(after, 'stress')).toBeLessThanOrEqual(WEATHER_RULES.coldUnpoweredStress);

    const warm = tired(withPower(inWeather('coldSnap')));
    expect(unpoweredCold(warm)).toBe(false);
    expect(produce(warm, (d) => coldHardship(d)).humans).toEqual(warm.humans);

    const rest = (g: GameState) => stat(resolveTurn(g, [], {}, ['h1']), 'stamina') - 10;
    const restCold = rest(cold);
    expect(restCold).toBe(
      Math.floor(rest(tired(inWeather(null))) * WEATHER_RULES.coldUnpoweredRestFactor),
    );
    expect(rest(warm)).toBeGreaterThan(restCold);
  });

  it('adds the stress only every other turn', () => {
    const cold = inWeather('coldSnap');
    const stress = (g: GameState) => g.humans.reduce((n, h) => n + h.stats.stress, 0);
    let onTurns = 0;
    for (let t = 10; t < 40; t++) {
      const after = produce({ ...cold, turnsElapsed: t }, (d) => coldHardship(d));
      if (t % 2 === 1) expect(stress(after)).toBe(stress(cold));
      else if (stress(after) > stress(cold)) onTurns++;
    }
    expect(onTurns).toBeGreaterThan(5); // Discipline spares some, never all
  });

  it('spares the stress of a base with a Sleeping Area, but not the exposure', () => {
    const tired = (g: GameState): GameState => ({
      ...g,
      humans: g.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 10, stress: 0 } })),
    });
    const cold = tired(inWeather('coldSnap'));
    const shelter = {
      ...cold,
      base: { ...cold.base, facilities: [...cold.base.facilities, 'sleepingArea' as const] },
    };
    const after = produce(shelter, (d) => coldHardship(d));
    expect(stat(after, 'stress')).toBe(0);
    expect(stat(shelter, 'health') - stat(after, 'health')).toBe(WEATHER_RULES.coldExposureHealth);
    // Without one, at least someone gains stress.
    const bare = produce(cold, (d) => coldHardship(d));
    expect(bare.humans.some((h) => h.stats.stress > 0)).toBe(true);
  });

  it('does not hurt the rested: exposure needs stamina under the limit', () => {
    const rested = inWeather('coldSnap');
    expect(stat(rested, 'stamina')).toBeGreaterThanOrEqual(WEATHER_RULES.coldExposureStaminaBelow);
    const after = produce(rested, (d) => coldHardship(d));
    expect(stat(after, 'health')).toBe(stat(rested, 'health'));
  });
});

describe('storm', () => {
  it('takes 10 off the alert chance and knocks the power out', () => {
    const g = inWeather(null);
    const dry = alertChance('many', g.humans, 0, { traits: [], weather: null }).result;
    const storm = alertChance('many', g.humans, 0, { traits: [], weather: 'storm' }).result;
    expect(dry - storm).toBeCloseTo(WEATHER_RULES.stormAlertReduction, 5);
    expect(hasElectricity(withPower(inWeather(null)))).toBe(true);
    expect(hasElectricity(withPower(inWeather('storm')))).toBe(false);
  });

  it('burns no fuel during a blackout', () => {
    const g = withPower(inWeather('storm'), 50);
    expect(produce(g, (d) => runGenerator(d)).base.generator.fuelTurns).toBe(50);
  });

  it('gives a built Well a 50% chance a turn of one extra bottle', () => {
    const turns = 800;
    const extra = bottlesOver('storm', turns) - turns;
    expect(extra / turns).toBeGreaterThan(0.42);
    expect(extra / turns).toBeLessThan(0.58);
  });

  it('wears a driven vehicle 1 more a turn', () => {
    const party = [{ inventory: [{ item: 'familySedan' as const, quantity: 1, durability: 50 }] }];
    wearVehicles(party, 0);
    const plain = party[0]?.inventory[0]?.durability ?? 0;
    wearVehicles(party, WEATHER_RULES.stormExtraVehicleWear);
    const stormy = plain - (party[0]?.inventory[0]?.durability ?? 0);
    expect(stormy).toBe(1 + WEATHER_RULES.stormExtraVehicleWear);
  });

  it('strikes only survivors away from the base, a few percent of the time, less with Luck', () => {
    expect(lightningChance(0)).toBeCloseTo(WEATHER_RULES.lightningChance, 5);
    expect(lightningChance(20)).toBeLessThan(lightningChance(0));
    expect(lightningChance(10_000)).toBe(WEATHER_RULES.lightningMinChance);

    // Everyone at home: never struck.
    const home = inWeather('storm');
    expect(produce(home, (d) => lightningStrikes(d)).humans).toEqual(home.humans);

    // One survivor out on a visit.
    const order = [
      { kind: 'visit' as const, locationId: home.locations[0]?.id ?? '', humanIds: ['h1'] },
    ];
    const out = resolveTurn(inWeather('storm'), order);
    expect(whereabouts(out, [], 'h1').type).not.toBe('base');
    let struck = 0;
    const trials = 1500;
    for (let i = 0; i < trials; i++) {
      const g = { ...out, seed: `STORM-${i}` };
      const after = produce(g, (d) => lightningStrikes(d));
      const was = g.humans.find((h) => h.id === 'h1');
      const now = after.humans.find((h) => h.id === 'h1');
      if (was && now && now.stats.health < was.stats.health) {
        struck++;
        expect(was.stats.health - now.stats.health).toBeLessThanOrEqual(
          WEATHER_RULES.lightningDamage,
        );
        expect(now.stats.health).toBeGreaterThanOrEqual(1);
        expect(now.stats.trauma).toBe(Math.min(was.stats.trauma + 1, now.stats.trauma));
      }
    }
    expect(struck / trials).toBeGreaterThan(0.005);
    expect(struck / trials).toBeLessThan(0.05);
  });
});

describe('fog', () => {
  it('takes 10 off the alert chance and adds 10 to the flee target', () => {
    const g = inWeather(null);
    const dry = alertChance('many', g.humans, 0, { traits: [], weather: null }).result;
    const fog = alertChance('many', g.humans, 0, { traits: [], weather: 'fog' }).result;
    expect(dry - fog).toBeCloseTo(WEATHER_RULES.fogAlertReduction, 5);
    const plain = fleeTarget(g.humans, 0, { traits: [], weather: null }).result;
    expect(fleeTarget(g.humans, 0, { traits: [], weather: 'fog' }).result - plain).toBe(
      WEATHER_RULES.fogFleeBonus,
    );
  });

  it('stops vehicles being driven, and the watchtower sees only 2 turns ahead', () => {
    const party = [{ inventory: [{ item: 'familySedan' as const, quantity: 1 }] }];
    expect(drivingCheck(party, inWeather(null)).drives).toBe(true);
    expect(drivingCheck(party, inWeather('fog')).drives).toBe(false);
    expect(warningTurns(inWeather('fog'), 6)).toBe(WEATHER_RULES.fogWatchtowerTurns);
    expect(warningTurns(inWeather(null), 6)).toBe(6);
  });
});

describe('weather effects over many turns', () => {
  it('keep a run valid through every kind of weather', () => {
    for (const kind of ['rain', 'heatWave', 'coldSnap', 'storm', 'fog'] as const) {
      let g = withPower(inWeather(kind, `RUN-${kind}`));
      for (let i = 0; i < 40 && g.humans.length > 0; i++) g = resolveTurn(g);
      for (const h of g.humans) {
        expect(h.stats.health).toBeGreaterThanOrEqual(0);
        expect(h.stats.hunger).toBeGreaterThanOrEqual(0);
      }
    }
    expect(ITEMS.waterBottle.name).toBe('Water Bottle');
    expect(SURVIVAL_RULES.thirstPerTurn).toBeGreaterThan(0);
  });
});
