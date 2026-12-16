import {
  CONSTRUCTION_MATERIALS,
  itemDef,
  ITEMS,
  LOCATION_RULES,
  categoryMax,
  LOCATION_TYPE_IDS,
  typeCategories,
  ZOMBIE_TIER_IDS,
  ZOMBIE_TIERS,
} from '@/content';
import { randomSurvivorLevels } from '../humans';
import { distanceWeight, zombieWeight } from './difficulty';
import { generateLocations, hasSignsOfSurvivors, itemCategories } from './generate';
import { LocationSchema } from './schema';

const SEEDS = Array.from({ length: 150 }, (_, i) => `LOC-${i}`);
// Generating 1,500 locations is the slow part of this file, so each week's are
// made once and shared (generation is pure; no test changes what it gets back).
const weeks = new Map<number, ReturnType<typeof generateLocations>[]>();
/** Every seed's locations in `week`, one list per seed. */
const locationsIn = (week: number) => {
  let lists = weeks.get(week);
  if (!lists) {
    lists = SEEDS.map((seed) => generateLocations(seed, week, LOCATION_RULES.count));
    weeks.set(week, lists);
  }
  return lists;
};
const allLocations = () => locationsIn(1).flat();

describe('generateLocations', () => {
  it('is the same for the same seed and day', () => {
    expect(generateLocations('ABCD-EFGH', 3, LOCATION_RULES.count)).toEqual(
      generateLocations('ABCD-EFGH', 3, LOCATION_RULES.count),
    );
  });

  it('differs between days and between seeds', () => {
    const names = (seed: string, week: number) =>
      generateLocations(seed, week, LOCATION_RULES.count).map((l) => l.name);
    expect(names('ABCD-EFGH', 1)).not.toEqual(names('ABCD-EFGH', 2));
    expect(names('ABCD-EFGH', 1)).not.toEqual(names('ABCD-EFGJ', 1));
  });

  it('creates the requested number of locations with unique ids and names', () => {
    for (const week of locationsIn(2)) {
      expect(week).toHaveLength(LOCATION_RULES.count);
      expect(new Set(week.map((l) => l.id)).size).toBe(week.length);
      expect(new Set(week.map((l) => l.name)).size).toBe(week.length);
    }
  });

  it('rolls each slot independently, so fewer slots give the same first locations', () => {
    expect(generateLocations('ABCD-EFGH', 2, 7)).toEqual(
      generateLocations('ABCD-EFGH', 2, 10).slice(0, 7),
    );
  });

  it('produces valid locations that start unscouted', () => {
    for (const location of allLocations()) {
      expect(LocationSchema.safeParse(location).success).toBe(true);
      expect(location.scouted).toBe(false);
      expect(location.distance).toBeGreaterThanOrEqual(1);
      expect(location.distance).toBeLessThanOrEqual(5);
    }
  });

  it('only has items from categories its type can hold', () => {
    for (const location of allLocations()) {
      const allowed: readonly string[] = typeCategories(location.type);
      for (const stack of location.hidden.items) {
        expect(allowed).toContain(ITEMS[stack.item].category);
      }
      expect(location.hidden.items.length).toBeGreaterThan(0);
    }
  });

  it('lists public item categories that match the hidden items', () => {
    for (const location of allLocations()) {
      const fromItems = new Set(location.hidden.items.map((s) => ITEMS[s.item].category));
      expect(new Set(itemCategories(location))).toEqual(fromItems);
    }
  });

  it('only places other survivors where there are no or few zombies', () => {
    let npcs = 0;
    for (const location of allLocations()) {
      if (location.hidden.npc) {
        npcs++;
        expect(ZOMBIE_TIERS[location.hidden.zombies].allowsNpc).toBe(true);
        expect(hasSignsOfSurvivors(location)).toBe(true);
      }
    }
    expect(npcs).toBeGreaterThan(0); // they do actually appear
  });

  it('gives other survivors their own starting items, fresh for the week they appear', () => {
    const week = 12;
    const weekStart = (week - 1) * 7 * 4;
    const npcs = locationsIn(week)
      .flat()
      .flatMap((l) => (l.hidden.npc ? [l.hidden.npc.human] : []));
    expect(npcs.length).toBeGreaterThan(0);
    for (const npc of npcs) {
      // The same kit as any survivor: a weapon, a medicine and a food.
      expect(npc.inventory.map((s) => ITEMS[s.item].category).sort()).toEqual([
        'food',
        'medicine',
        'weapon',
      ]);
      for (const stack of npc.inventory) {
        if (stack.expiresAtTurn !== undefined) {
          const def = itemDef(stack.item);
          const keeps = def.category === 'food' ? def.expiresInTurns : undefined;
          expect(stack.expiresAtTurn).toBe(weekStart + (keeps ?? NaN));
        }
      }
    }
  });

  it('rolls every zombie tier and every NPC attitude across many runs', () => {
    const tiers = new Set(allLocations().map((l) => l.hidden.zombies));
    expect(tiers.size).toBe(Object.keys(ZOMBIE_TIERS).length);
    const attitudes = new Set(allLocations().flatMap((l) => l.hidden.npc?.attitude ?? []));
    expect(attitudes.size).toBe(3);
  });
});

describe('item weighting by location type', () => {
  it('gives farms mostly food and pharmacies mostly medicine', () => {
    // By item count: consumables come in many different kinds, so they make many small stacks.
    const share = (type: 'farm' | 'pharmacy', category: string) => {
      const stacks = allLocations()
        .filter((l) => l.type === type)
        .flatMap((l) => l.hidden.items);
      const count = (list: typeof stacks) => list.reduce((sum, s) => sum + s.quantity, 0);
      return count(stacks.filter((s) => ITEMS[s.item].category === category)) / count(stacks);
    };
    // Materials are heavy at a farm too, so food is about 4 in 10 items, with wide sampling noise.
    expect(share('farm', 'food')).toBeGreaterThan(0.3);
    expect(share('pharmacy', 'medicine')).toBeGreaterThan(0.5);
  });

  it('follows the weights: a heavier category is found more often', () => {
    const farm = allLocations().filter((l) => l.type === 'farm');
    const count = (c: string) =>
      farm.filter((l) => l.hidden.items.some((s) => ITEMS[s.item].category === c)).length;
    expect(count('food')).toBeGreaterThan(count('vehicle'));
  });
});

describe('distance and horde guarantees and weights', () => {
  it('always has one of every distance and one of every horde size', () => {
    const { min, max } = LOCATION_RULES.distance;
    for (const week of [1, 12]) {
      for (const locs of locationsIn(week)) {
        const distances = new Set(locs.map((l) => l.distance));
        const hordes = new Set(locs.map((l) => l.hidden.zombies));
        for (let d = min; d <= max; d++) expect(distances.has(d)).toBe(true);
        for (const z of ZOMBIE_TIER_IDS) expect(hordes.has(z)).toBe(true);
      }
    }
  });

  it('uses the written weights exactly at the tipping week', () => {
    const w = LOCATION_RULES.difficulty.tippingWeek;
    for (const z of ZOMBIE_TIER_IDS) expect(zombieWeight(z, w)).toBeCloseTo(ZOMBIE_TIERS[z].weight);
    expect(distanceWeight(1, w)).toBeCloseTo(LOCATION_RULES.distanceWeights[0] as number);
  });

  it('makes overwhelming hordes and far locations likelier later, and the easy ones rarer', () => {
    for (const [early, late] of [
      [1, 6],
      [6, 12],
    ] as const) {
      expect(zombieWeight('overwhelming', late)).toBeGreaterThan(
        zombieWeight('overwhelming', early),
      );
      expect(zombieWeight('none', late)).toBeLessThan(zombieWeight('none', early));
      expect(distanceWeight(5, late)).toBeGreaterThan(distanceWeight(5, early));
      expect(distanceWeight(1, late)).toBeLessThan(distanceWeight(1, early));
    }
  });

  it('spawns more overwhelming hordes and far locations in later weeks (over many seeds)', () => {
    // 50 seeds × 30 unguaranteed locations a week is plenty: week 12 is ~7× likelier
    // than week 1 to roll an overwhelming horde (the weights drift 1.35× a week).
    const rest = (week: number) =>
      SEEDS.slice(0, 50).flatMap((seed) => generateLocations(seed, week, 40).slice(10));
    const share = (locs: ReturnType<typeof rest>, f: (l: (typeof locs)[number]) => boolean) =>
      locs.filter(f).length / locs.length;
    const early = rest(1);
    const late = rest(12);
    expect(share(late, (l) => l.hidden.zombies === 'overwhelming')).toBeGreaterThan(
      share(early, (l) => l.hidden.zombies === 'overwhelming'),
    );
    expect(share(late, (l) => l.distance === 5)).toBeGreaterThan(
      share(early, (l) => l.distance === 5),
    );
  });
});

describe('materials found', () => {
  it('come up by find weight: Wood : Components : Machine Parts : Electronic Parts ≈ 5:3:1:1', () => {
    const found = Object.fromEntries(CONSTRUCTION_MATERIALS.map((m) => [m, 0]));
    for (const l of allLocations()) {
      for (const s of l.hidden.items)
        if (s.item in found) found[s.item] = (found[s.item] ?? 0) + s.quantity;
    }
    const all = Object.values(found).reduce((a, b) => a + b, 0);
    expect((found.wood ?? 0) / all).toBeCloseTo(0.5, 1);
    expect((found.components ?? 0) / all).toBeCloseTo(0.3, 1);
    expect((found.machineParts ?? 0) / all).toBeCloseTo(0.1, 1);
    expect((found.electronicParts ?? 0) / all).toBeCloseTo(0.1, 1);
  });
});

describe('consumables found', () => {
  it('are over half fuel and weapon supplies, the rest skill items', () => {
    let supplies = 0;
    let all = 0;
    for (const l of allLocations()) {
      for (const s of l.hidden.items) {
        const def = ITEMS[s.item];
        if (def.category !== 'consumable') continue;
        all += s.quantity;
        if ('repairs' in def) supplies += s.quantity;
      }
    }
    // Gas Can 7.7 + three weapon supplies at 4 × 1.3, against 15 skill items at 1.
    const supplyWeight = 7.7 + 3 * 4 * 1.3;
    expect(supplies / all).toBeCloseTo(supplyWeight / (supplyWeight + 15), 1);
  });
});

describe('loot by danger', () => {
  it('grows with the zombie tier, while the average stays about the same', () => {
    const items = (tier: string) => {
      const locs = allLocations().filter((l) => l.hidden.zombies === tier);
      const all = locs.reduce((n, l) => n + l.hidden.items.reduce((m, s) => m + s.quantity, 0), 0);
      return all / locs.length;
    };
    const tiers = Object.keys(ZOMBIE_TIERS);
    const means = tiers.map(items);
    // Strictly more items at each tier up (a wide margin, so sampling noise can't flip a pair).
    means.forEach((m, i) => {
      if (i > 0) expect(m).toBeGreaterThan(means[i - 1] ?? Infinity);
    });
    expect((means[5] ?? 0) / (means[0] ?? 1)).toBeGreaterThan(2);
  });

  it('has loot multiples that rise with the tier', () => {
    const loot = Object.values(ZOMBIE_TIERS).map((z) => z.loot);
    expect([...loot].sort((a, b) => a - b)).toEqual(loot);
    const weights = Object.values(ZOMBIE_TIERS);
    const mean =
      weights.reduce((n, z) => n + z.loot * z.weight, 0) /
      weights.reduce((n, z) => n + z.weight, 0);
    expect(mean).toBeGreaterThan(0.9);
    expect(mean).toBeLessThan(1.1);
  });
});

describe('Gas Cans found', () => {
  it('are twice as common as at the old weight, while other consumables keep their rate', () => {
    let gas = 0;
    let others = 0;
    const locs = allLocations();
    for (const l of locs) {
      for (const s of l.hidden.items) {
        if (ITEMS[s.item].category !== 'consumable') continue;
        if (s.item === 'gasCan') gas += s.quantity;
        else others += s.quantity;
      }
    }
    // Measured on the old rules: 0.223 Gas Cans and 1.72 other consumables per location.
    expect(gas / locs.length).toBeGreaterThan(0.4);
    expect(gas / locs.length).toBeLessThan(0.5);
    expect(others / locs.length).toBeGreaterThan(1.6);
    expect(others / locs.length).toBeLessThan(1.9);
  });
});

describe('weapons found', () => {
  it('are Tier 1 : 2 : 3 : 4 at about 4 : 3 : 2 : 1, never a unique Tier 5', () => {
    const byTier = [0, 0, 0, 0, 0];
    for (const l of allLocations()) {
      for (const s of l.hidden.items) {
        const d = ITEMS[s.item];
        if (d.category === 'weapon') byTier[d.tier - 1] = (byTier[d.tier - 1] ?? 0) + s.quantity;
      }
    }
    const all = byTier.reduce((a, b) => a + b, 0);
    const expected = [4, 3, 2, 1].map((w) => w / 10);
    expected.forEach((e, i) => expect((byTier[i] ?? 0) / all).toBeCloseTo(e, 1));
    expect(byTier[4]).toBe(0); // uniques are never loot
  });
});

describe('item totals per category', () => {
  const total = (l: ReturnType<typeof allLocations>[number], c: string) =>
    l.hidden.items
      .filter((s) => ITEMS[s.item].category === c)
      .reduce((sum, s) => sum + s.quantity, 0);

  it('never exceeds the maximum for the category and location type', () => {
    for (const l of allLocations()) {
      for (const c of [
        'food',
        'weapon',
        'medicine',
        'consumable',
        'vehicle',
        'material',
      ] as const) {
        // A dangerous location holds up to its tier's `loot` times the maximum (rounded up).
        const scale = c === 'vehicle' ? 1 : ZOMBIE_TIERS[l.hidden.zombies].loot;
        expect(total(l, c)).toBeLessThanOrEqual(Math.ceil(categoryMax(l.type, c) * scale));
      }
    }
  });

  it('has the agreed maximums', () => {
    expect(categoryMax('supermarket', 'food')).toBe(15);
    expect(categoryMax('pharmacy', 'food')).toBe(6);
    expect(categoryMax('policeStation', 'food')).toBe(0);
    for (const t of LOCATION_TYPE_IDS) expect(categoryMax(t, 'vehicle')).toBeLessThanOrEqual(1);
    expect(categoryMax('policeStation', 'weapon')).toBeGreaterThanOrEqual(2);
  });

  it('reaches the maximum sometimes, and never gives a police station food', () => {
    const locs = allLocations();
    const supermarkets = locs.filter((l) => l.type === 'supermarket');
    expect(Math.max(...supermarkets.map((l) => total(l, 'food')))).toBeGreaterThan(10);
    for (const l of locs.filter((l) => l.type === 'policeStation'))
      expect(total(l, 'food')).toBe(0);
  });
});

describe('survivors met at locations', () => {
  it('have a level in their week’s range', () => {
    for (const week of [1, 2, 12]) {
      const range = randomSurvivorLevels(week);
      const npcs = locationsIn(week)
        .flat()
        .map((l) => l.hidden.npc)
        .filter((n) => n !== null);
      expect(npcs.length).toBeGreaterThan(20);
      for (const n of npcs) {
        expect(n.human.stats.level).toBeGreaterThanOrEqual(range.min);
        expect(n.human.stats.level).toBeLessThanOrEqual(range.max);
      }
    }
  });
});
