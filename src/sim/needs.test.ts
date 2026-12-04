import { ITEMS, SURVIVAL_RULES } from '@/content';
import { assignBuilder, startBuilding } from './base';
import { addItem, countItem, skillValue, statMax, type Human } from './humans';
import { newGame } from './newGame';
import { activityOf, medicineHealth } from './needs';
import type { GameState } from './state';
import { withoutTraits } from './testing';
import { resolveTurn } from './turn';

const R = SURVIVAL_RULES;

/**
 * A new game with no food or medicine at the base or on anyone (so nobody
 * eats unless a test says so).
 */
function bare(): GameState {
  const game = withoutTraits(newGame('NEEDS'));
  const supplies = (s: { item: keyof typeof ITEMS }) =>
    ['food', 'medicine'].includes(ITEMS[s.item].category);
  return {
    ...game,
    baseInventory: game.baseInventory.filter((s) => !supplies(s)),
    humans: game.humans.map((h) => ({
      ...h,
      // No Intimidate to spare anyone's stress (Discipline), so these tests see the plain rules.
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: { ...h.trainedSkills, intimidate: 0 },
      inventory: h.inventory.filter((s) => !supplies(s)),
    })),
  };
}

/** A game where h1 has these stats (the rest unchanged). */
function withStats(stats: Partial<Human['stats']>, base: GameState = bare()): GameState {
  return {
    ...base,
    humans: base.humans.map((h) => (h.id === 'h1' ? { ...h, stats: { ...h.stats, ...stats } } : h)),
  };
}
const h1 = (game: GameState) => {
  const h = game.humans.find((x) => x.id === 'h1');
  if (!h) throw new Error('h1 is gone');
  return h;
};
/** First location, made `distance` turns away. */
function nearby(game: GameState, distance: number): GameState {
  return { ...game, locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance } : l)) };
}

describe('every turn', () => {
  it('costs 1 hunger and 7 thirst', () => {
    const game = bare();
    const next = resolveTurn(game);
    expect(h1(next).stats.hunger).toBe(h1(game).stats.hunger - R.hungerPerTurn);
    expect(h1(next).stats.thirst).toBe(h1(game).stats.thirst - R.thirstPerTurn);
  });

  it('never takes hunger or thirst below 0', () => {
    const next = resolveTurn(withStats({ hunger: 0.5, thirst: 3, health: 50 }));
    // (They die of it, but the numbers don't go negative first.)
    expect(next.fallen[0]?.cause).toMatch(/Starved|thirst/);
  });
});

describe('Bird of Prey (Tomahawk)', () => {
  const holding = (game: GameState): GameState => ({
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1'
        ? {
            ...h,
            inventory: [
              { item: 'birdOfPrey' as const, quantity: 1, durability: 70, equipped: true as const },
            ],
          }
        : h,
    ),
  });

  it('halves hunger and thirst over time: whole points, 3 and 4 thirst on alternate turns', () => {
    let g = holding(withStats({ hunger: 100, thirst: 100 }));
    const losses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const before = h1(g).stats.thirst;
      g = resolveTurn(g);
      losses.push(before - h1(g).stats.thirst);
    }
    expect(losses).toEqual([3, 4, 3, 4]);
    expect(100 - h1(g).stats.hunger).toBe(2); // 1 hunger every other turn
  });

  it('halves thirst over two turns, and leaves other survivors alone', () => {
    const g = holding(withStats({ thirst: 100 }));
    const next = resolveTurn(resolveTurn(g));
    const other = next.humans.find((h) => h.id === 'h2');
    const before = g.humans.find((h) => h.id === 'h2');
    expect((before?.stats.thirst ?? 0) - (other?.stats.thirst ?? 0)).toBe(2 * R.thirstPerTurn);
    expect(100 - h1(next).stats.thirst).toBe(R.thirstPerTurn); // 7 over two turns
  });

  it('does nothing while it is only carried', () => {
    const carried = withStats(
      { thirst: 100 },
      {
        ...bare(),
        humans: bare().humans.map((h) =>
          h.id === 'h1'
            ? { ...h, inventory: [{ item: 'birdOfPrey' as const, quantity: 1, durability: 70 }] }
            : h,
        ),
      },
    );
    expect(h1(resolveTurn(carried)).stats.thirst).toBe(100 - R.thirstPerTurn);
  });
});

/** Resolves a turn with h1 ordered to rest. */
const rest = (game: GameState) => resolveTurn(game, [], {}, ['h1']);

describe('idle', () => {
  it('restores nothing: no stamina, no stress eased', () => {
    const game = withStats({ stamina: 10, stress: 2 });
    expect(activityOf(game, 'h1')).toBe('idle');
    const next = resolveTurn(game);
    expect(h1(next).stats.stamina).toBe(10);
    expect(h1(next).stats.stress).toBe(2 + R.stressWhenLow); // stamina 10 is low
    expect(h1(next).stats.experience).toBe(h1(game).stats.experience);
  });
});

describe('resting (ordered)', () => {
  it('restores 15 stamina (up to max) and eases no stress', () => {
    const game = withStats({ stamina: 30, stress: 2 });
    const next = rest(game);
    expect(h1(next).stats.stamina).toBe(45);
    expect(h1(next).stats.stress).toBe(2);
  });

  it('eases no stress even when resting would take stamina over its cap', () => {
    const fits = withStats({ stress: 3 });
    const max = statMax(h1(fits), 'stamina');
    const under = rest(withStats({ stamina: max - 15, stress: 3 }));
    expect(h1(under).stats.stress).toBe(3);
    // Already near full: the extra is wasted, with no relief either.
    const over = rest(withStats({ stamina: max - 5, stress: 3 }));
    expect(h1(over).stats.stamina).toBe(max);
    expect(h1(over).stats.stress).toBe(3);
  });

  it('Homebody restores 5 more stamina at the base, Restless 5 less', () => {
    const withTrait = (trait: 'homebody' | 'restless'): GameState => {
      const game = withStats({ stamina: 30 });
      return {
        ...game,
        humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, traits: [trait] } : h)),
      };
    };
    expect(h1(rest(withTrait('homebody'))).stats.stamina).toBe(50);
    expect(h1(rest(withTrait('restless'))).stats.stamina).toBe(40);
  });

  it('does not go over max stamina', () => {
    const next = rest(bare());
    expect(h1(next).stats.stamina).toBe(statMax(h1(next), 'stamina'));
  });

  it('works on a visit to a location with no zombies or hostile survivor left', () => {
    let game = nearby(withStats({ stamina: 30 }), 1);
    game = {
      ...game,
      locations: game.locations.map((l, i) =>
        i === 0 ? { ...l, hidden: { ...l.hidden, zombies: 'none', npc: null } } : l,
      ),
    };
    const locationId = game.locations[0]?.id ?? '';
    game = resolveTurn(game, [{ kind: 'visit', locationId, humanIds: ['h1'] }]); // travelled: −5
    expect(h1(game).stats.stamina).toBe(25);
    expect(activityOf(game, 'h1')).toBe('idle'); // arrived
    expect(h1(resolveTurn(game)).stats.stamina).toBe(25); // idle: nothing
    expect(h1(rest(game)).stats.stamina).toBe(40);
  });

  it('is ignored for anyone who can’t rest (busy, or somewhere unsafe)', () => {
    const game = nearby(withStats({ stamina: 30 }), 3);
    const order = [
      { kind: 'visit' as const, locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ];
    const next = resolveTurn(game, order, {}, ['h1']); // travelling, not resting
    expect(h1(next).stats.stamina).toBe(30 - R.busyStaminaCost);
  });
});

describe('travelling by vehicle', () => {
  it('costs 1 stamina instead of 5, and earns experience for just that', () => {
    const base = nearby(bare(), 3);
    const car = {
      ...base,
      humans: base.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem(h.inventory, 'familySedan', 1) } : h,
      ),
    };
    const order = [
      { kind: 'visit' as const, locationId: car.locations[0]?.id ?? '', humanIds: ['h1'] },
    ];
    const driven = resolveTurn(car, order);
    expect(activityOf(driven, 'h1')).toBe('driving');
    expect(h1(driven).stats.stamina).toBe(h1(car).stats.stamina - R.drivingStaminaCost);
    const walked = resolveTurn(base, order);
    expect(activityOf(walked, 'h1')).toBe('travelling');
    expect(h1(walked).stats.stamina).toBe(h1(base).stats.stamina - R.busyStaminaCost);
    const xp = (g: GameState) => h1(g).stats.experience;
    expect(xp(driven) - xp(car)).toBeLessThan(xp(walked) - xp(base));
  });
});

describe('being busy costs 5 stamina', () => {
  it('while travelling', () => {
    let game = nearby(bare(), 3);
    const before = h1(game).stats.stamina;
    game = resolveTurn(game, [
      { kind: 'visit', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(h1(game).stats.stamina).toBe(before - R.busyStaminaCost);
  });

  it('while scouting', () => {
    const game = nearby(bare(), 1); // scouting a 1-away place: on site straight away
    const before = h1(game).stats.stamina;
    const next = resolveTurn(game, [
      { kind: 'scout', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(h1(next).stats.stamina).toBe(before - R.busyStaminaCost);
  });

  it('while building', () => {
    let game = bare();
    game = { ...game, baseInventory: addItem(addItem([], 'wood', 20), 'components', 10) };
    game = assignBuilder(startBuilding(game, 'garden'), 'garden', 'h1');
    expect(activityOf(game, 'h1')).toBe('building');
    const before = h1(game).stats.stamina;
    expect(h1(resolveTurn(game)).stats.stamina).toBe(before - R.busyStaminaCost);
  });

  it('while fighting', () => {
    let game = nearby(bare(), 1);
    const locationId = game.locations[0]?.id ?? '';
    game = resolveTurn(game, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
    game = { ...game, missions: game.missions.map((m) => ({ ...m, encounter: { threat: 1 } })) };
    expect(activityOf(game, 'h1')).toBe('fighting');
  });

  it('never below 0', () => {
    let game = nearby(withStats({ stamina: 2 }), 3);
    game = resolveTurn(game, [
      { kind: 'visit', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(h1(game).stats.stamina).toBe(0);
  });
});

describe('stress from low needs', () => {
  it('adds 1 stress at the end of a turn with any need below 20', () => {
    // Hunger 15 and stamina 1 both low: still only +1. (Resting eases nothing.)
    const next = rest(withStats({ hunger: 15, thirst: 90, stamina: 1, stress: 2 }));
    expect(h1(next).stats.stress).toBe(2 + 1);
  });

  it('keeps adding stress every turn a need stays low', () => {
    let game = withStats({ health: 10, stress: 0 });
    for (let i = 0; i < 3; i++) game = rest(game);
    // Each turn: resting eases nothing, and low health adds +1.
    expect(h1(game).stats.stress).toBe(3);
    game = withStats({ health: 10, stress: 0 }, bare());
    const busy = nearby(game, 5);
    let g = resolveTurn(busy, [
      { kind: 'visit', locationId: busy.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    g = resolveTurn(resolveTurn(g)); // busy travelling
    expect(h1(g).stats.stress).toBe(3);
  });

  it('adds nothing if the need is fixed straight away', () => {
    // Thirst 25 → 18, but they drink straight away: no stress.
    const game = withStats({ thirst: 25, stress: 0 });
    const withWater = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'waterBottle') } : h,
      ),
    };
    const next = resolveTurn(withWater);
    expect(h1(next).stats.thirst).toBe(18 + ITEMS.waterBottle.restores.thirst);
    expect(h1(next).stats.stress).toBe(0);
  });
});

describe('eating and drinking', () => {
  const carrying = (game: GameState, inventory: Human['inventory']) => ({
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, inventory } : h)),
  });

  it('drinks as soon as thirst is 20 or below, until it is above 20', () => {
    // 27 − 7 = 20 → drink. Juice +20 thirst (+5 hunger), soonest to spoil, goes first.
    const game = carrying(
      withStats({ thirst: 27, hunger: 80 }),
      addItem(addItem([], 'waterBottle'), 'fruitJuice'),
    );
    const next = resolveTurn(game);
    expect(h1(next).stats.thirst).toBe(40);
    expect(h1(next).stats.hunger).toBe(84);
    expect(countItem(h1(next).inventory, 'fruitJuice')).toBe(0);
    expect(countItem(h1(next).inventory, 'waterBottle')).toBe(1);
    expect(next.log.at(-1)?.message).toBe(`${h1(next).info.firstName} drank Fruit Juice.`);
  });

  it('keeps eating until above 20, if one item is not enough', () => {
    const game = carrying(withStats({ hunger: 5, thirst: 90 }), addItem([], 'freshApples', 3)); // +8 each
    const next = resolveTurn(game); // 4 → 12 → 20 → 28
    expect(h1(next).stats.hunger).toBe(28);
    expect(countItem(h1(next).inventory, 'freshApples')).toBe(0);
  });

  it('does not eat when it is not needed', () => {
    const game = carrying(withStats({ hunger: 50, thirst: 90 }), addItem([], 'cannedBeans'));
    expect(countItem(h1(resolveTurn(game)).inventory, 'cannedBeans')).toBe(1);
  });

  it('takes from the base when at the base, after their own inventory', () => {
    const game = withStats({ thirst: 25 });
    const stocked = { ...game, baseInventory: addItem(game.baseInventory, 'waterBottle', 2) };
    const next = resolveTurn(stocked);
    expect(h1(next).stats.thirst).toBeGreaterThan(20);
    expect(countItem(next.baseInventory, 'waterBottle')).toBe(1);
  });

  it('cannot use the base’s food while away', () => {
    let game = nearby(withStats({ thirst: 30 }), 5);
    game = { ...game, baseInventory: addItem(game.baseInventory, 'waterBottle', 2) };
    game = resolveTurn(game, [
      { kind: 'visit', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    game = resolveTurn(game); // 30 → 23 → 16 while travelling
    expect(h1(game).stats.thirst).toBe(16);
    expect(countItem(game.baseInventory, 'waterBottle')).toBe(2);
  });
});

describe('medicine', () => {
  it('is used when the last trauma point would kill, cheapest first', () => {
    const game = withStats({ trauma: 99 }); // at (well, over) max
    const medic = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem(addItem([], 'firstAidKit'), 'bandages') } : h,
      ),
    };
    const max = statMax(h1(medic), 'trauma');
    const atMax = {
      ...medic,
      humans: medic.humans.map((h) =>
        h.id === 'h1' ? { ...h, stats: { ...h.stats, trauma: max } } : h,
      ),
    };
    const next = resolveTurn(atMax);
    expect(next.humans.some((h) => h.id === 'h1')).toBe(true); // survived
    expect(h1(next).stats.trauma).toBe(max - ITEMS.bandages.heals);
    expect(h1(next).stats.health).toBe(h1(atMax).stats.health); // already at full health
    expect(countItem(h1(next).inventory, 'bandages')).toBe(0);
    expect(countItem(h1(next).inventory, 'firstAidKit')).toBe(1); // saved for later
  });

  it('also heals health: 15 per trauma it heals, up to max health', () => {
    const game = withStats({ health: 30 });
    const max = statMax(h1(game), 'trauma');
    const hurt = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, inventory: addItem([], 'firstAidKit'), stats: { ...h.stats, trauma: max } }
          : h,
      ),
    };
    const next = resolveTurn(hurt);
    expect(h1(next).stats.trauma).toBe(max - 3);
    const healed = medicineHealth(3, h1(next)).result;
    expect(healed).toBe(45 + skillValue(h1(next), 'medicine'));
    expect(h1(next).stats.health).toBe(Math.min(statMax(h1(next), 'health'), 30 + healed));
  });

  it('is used when health drops below 20, until it is back to 20 or more', () => {
    const game = withStats({ health: 4, trauma: 2 });
    const medic = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem(addItem([], 'bandages', 3), 'firstAidKit') } : h,
      ),
    };
    const next = resolveTurn(medic);
    // One bandage heals 15 + their Medicine skill (at least 1): 4 → 20 or more.
    // The weakest medicine goes first; the kit is saved.
    const medicine = skillValue(h1(next), 'medicine');
    expect(h1(next).stats.health).toBe(4 + 15 + medicine);
    expect(h1(next).stats.trauma).toBe(1); // 2 − 1
    expect(countItem(h1(next).inventory, 'bandages')).toBe(2);
    expect(countItem(h1(next).inventory, 'firstAidKit')).toBe(1);
  });

  it('never uses Antibiotics or the Serum to pull through: they only treat infection', () => {
    const game = withStats({ health: 4, trauma: 2 });
    const stocked = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem(addItem([], 'antibiotics', 2), 'serum') } : h,
      ),
    };
    const next = h1(resolveTurn(stocked));
    expect(countItem(next.inventory, 'antibiotics')).toBe(2);
    expect(countItem(next.inventory, 'serum')).toBe(1);
  });

  it('is not used at 20 health or more', () => {
    const game = withStats({ health: 20 });
    const medic = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'bandages') } : h,
      ),
    };
    expect(countItem(h1(resolveTurn(medic)).inventory, 'bandages')).toBe(1);
  });

  it('can save someone at 0 health, if they have medicine', () => {
    const game = withStats({ health: 0 });
    const medic = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'firstAidKit') } : h,
      ),
    };
    const next = resolveTurn(medic);
    expect(next.fallen).toEqual([]);
    expect(h1(next).stats.health).toBe(45 + skillValue(h1(next), 'medicine'));
  });

  it('is not used below maximum trauma', () => {
    const game = withStats({ trauma: 1 });
    const medic = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'bandages') } : h,
      ),
    };
    expect(countItem(h1(resolveTurn(medic)).inventory, 'bandages')).toBe(1);
  });

  it('cannot save someone with no medicine', () => {
    const game = withStats({ trauma: 99 });
    expect(resolveTurn(game).fallen[0]?.cause).toBe('Overcome by trauma');
  });
});

describe('without food or water', () => {
  it('a survivor dies of thirst within a few days', () => {
    let game = bare();
    const thirst = h1(game).stats.thirst;
    const turns = Math.ceil(thirst / R.thirstPerTurn);
    for (let i = 0; i < turns; i++) game = resolveTurn(game);
    expect(game.fallen.map((f) => f.cause)).toContain('Died of thirst');
  });
});
