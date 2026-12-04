import { FACILITY_EFFECTS } from '@/content';
import { addItem, countItem, type Human } from '../humans';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { gardenFirstHarvestTurn, restExtraStressRelief } from './facilityEffects';
import { hasHotShowers, nextShowerTurn, takeShowers } from './showers';

const RULES = FACILITY_EFFECTS.latrine;
const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;

/** A safe run with a Latrine & Showers at `level`, a Generator (`on`), `water` bottles stored and h1 at 3 trauma. */
function base(level: number, { on = true, water = 10, trauma = 3 } = {}): GameState {
  const g = newGame('SHOWER');
  return {
    ...g,
    baseInventory: addItem([], 'waterBottle', water),
    humans: g.humans.map((h) => (h.id === 'h1' ? { ...h, stats: { ...h.stats, trauma } } : h)),
    base: {
      ...g.base,
      staticDefence: 100_000,
      facilities: ['latrine', 'generator'],
      builtAtTurn: { latrine: 0, generator: 0 },
      levels: { latrine: level, generator: 1 },
      generator: { on, fuelTurns: 1000 },
    },
  };
}

/** Runs the shower phase on `game` with `resting` resting. */
const shower = (game: GameState, resting: string[] = ['h1']): GameState => {
  const draft = structuredClone(game);
  takeShowers(draft, new Set(resting));
  return draft;
};

describe('Latrine & Showers', () => {
  it('eases 1 stress for those resting at the base, on top of the Sleeping Area', () => {
    const g = base(1);
    expect(restExtraStressRelief(g, true)).toBe(RULES.restStressRelief);
    expect(restExtraStressRelief(g, false)).toBe(0);
    const both: GameState = {
      ...g,
      base: {
        ...g.base,
        facilities: [...g.base.facilities, 'sleepingArea'],
        levels: { ...g.base.levels, sleepingArea: 2 },
      },
    };
    expect(restExtraStressRelief(both, true)).toBe(
      RULES.restStressRelief + FACILITY_EFFECTS.sleepingArea.level2.extraStressRelief,
    );
  });

  it('eases that stress through a turn of rest, but not for anyone left idle', () => {
    const g = base(1);
    const stressed: GameState = {
      ...g,
      humans: g.humans.map((h) => (h.id === 'h1' ? { ...h, stats: { ...h.stats, stress: 2 } } : h)),
    };
    const rested = resolveTurn(stressed, [], {}, ['h1']).humans.find((h) => h.id === 'h1');
    expect(rested?.stats.stress).toBe(1);
    const idle = resolveTurn(stressed).humans.find((h) => h.id === 'h1');
    expect(idle?.stats.stress).toBe(2);
  });

  it('brings the Garden’s first harvest sooner', () => {
    const g = newGame('SHOWER');
    const garden: GameState = {
      ...g,
      base: {
        ...g.base,
        facilities: ['garden'],
        builtAtTurn: { garden: 10 },
        levels: { garden: 1 },
      },
    };
    const plain = gardenFirstHarvestTurn(garden) ?? 0;
    const composted: GameState = {
      ...garden,
      base: {
        ...garden.base,
        facilities: ['garden', 'latrine'],
        levels: { garden: 1, latrine: 1 },
      },
    };
    expect(plain - (gardenFirstHarvestTurn(composted) ?? 0)).toBe(RULES.gardenDaysSooner * 4);
  });

  it('has hot showers only at level 2 with the power on', () => {
    expect(hasHotShowers(base(1))).toBe(false);
    expect(hasHotShowers(base(2))).toBe(true);
    expect(hasHotShowers(base(2, { on: false }))).toBe(false);
  });

  it('a shower eases trauma and uses a Water Bottle, then waits its turn', () => {
    const after = shower(base(2));
    expect(h1(after).stats.trauma).toBe(3 - RULES.showerTrauma);
    expect(countItem(after.baseInventory, 'waterBottle')).toBe(10 - RULES.showerWater);
    expect(nextShowerTurn(after, 'h1')).toBe(after.turnsElapsed + RULES.showerEveryTurns);
    // Too soon for another.
    const again = shower(after);
    expect(h1(again).stats.trauma).toBe(3 - RULES.showerTrauma);
    // Once enough turns have passed, another.
    const later = shower({ ...after, turnsElapsed: after.turnsElapsed + RULES.showerEveryTurns });
    expect(h1(later).stats.trauma).toBe(3 - 2 * RULES.showerTrauma);
  });

  it('no shower without water, trauma, rest or level 2 power', () => {
    for (const game of [
      base(2, { water: 0 }),
      base(2, { trauma: 0 }),
      base(1),
      base(2, { on: false }),
    ]) {
      const after = shower(game);
      expect(h1(after).stats.trauma).toBe(h1(game).stats.trauma);
      expect(countItem(after.baseInventory, 'waterBottle')).toBe(
        countItem(game.baseInventory, 'waterBottle'),
      );
    }
    const notResting = shower(base(2), []);
    expect(h1(notResting).stats.trauma).toBe(3);
  });

  it('over many turns of rest, eases trauma steadily and never goes below 0', () => {
    let g = base(2, { trauma: 3, water: 50 });
    for (let t = 0; t < 40; t++) g = resolveTurn(g, [], {}, ['h1']);
    expect(h1(g).stats.trauma).toBe(0);
    // One shower per trauma point, each at least RULES.showerEveryTurns apart.
    const showers = g.log.filter((e) => e.message.includes('hot shower'));
    expect(showers).toHaveLength(3);
    const turns = showers.map((e) => e.turn).sort((a, b) => a - b);
    for (let i = 1; i < turns.length; i++) {
      expect((turns[i] ?? 0) - (turns[i - 1] ?? 0)).toBeGreaterThanOrEqual(RULES.showerEveryTurns);
    }
  });
});
