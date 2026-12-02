import {
  CACHE_IDS,
  CACHES,
  ITEMS,
  LOCATION_RULES,
  SPECIAL_LOCATION_RULES,
  UNIQUE_ITEM_IDS,
  ZOMBIE_TIERS,
} from '@/content';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { refreshLocationsWeekly } from './daily';
import type { Location } from './location';
import {
  cacheItems,
  generateSpecialLocation,
  isSpecial,
  revealLocation,
  shownCategories,
  specialLocationId,
  uniqueChance,
} from './special';

const WEEK = TURNS_PER_DAY * DAYS_PER_WEEK;
const SEEDS = Array.from({ length: 300 }, (_, i) => `SPECIAL-${i}`);
const WEEKS = [2, 3, 4, 6, 9];
const all = SEEDS.flatMap((seed) =>
  WEEKS.flatMap((week) => generateSpecialLocation(seed, week) ?? []),
);

describe('generateSpecialLocation', () => {
  it('never appears in week 1, then about half the weeks', () => {
    expect(SEEDS.every((s) => generateSpecialLocation(s, 1) === null)).toBe(true);
    expect(all.length / (SEEDS.length * WEEKS.length)).toBeCloseTo(
      SPECIAL_LOCATION_RULES.chance,
      1,
    );
  });

  it('is the same for the same seed and week', () => {
    expect(generateSpecialLocation('SAME', 5)).toEqual(generateSpecialLocation('SAME', 5));
  });

  it('is far, heavily infested, has nobody, and is unknown until scouted', () => {
    const floor = ZOMBIE_TIERS[SPECIAL_LOCATION_RULES.minZombies].tier;
    for (const l of all) {
      expect(l.id).toBe(specialLocationId(l.week));
      expect(l.distance).toBeGreaterThanOrEqual(SPECIAL_LOCATION_RULES.minDistance);
      expect(l.distance).toBeLessThanOrEqual(LOCATION_RULES.distance.max);
      expect(ZOMBIE_TIERS[l.hidden.zombies].tier).toBeGreaterThanOrEqual(floor);
      expect(l.hidden.npc).toBeNull();
      expect(l.name).toBe(SPECIAL_LOCATION_RULES.unknownName);
      expect(l.type).toBeNull();
      expect(l.scouted).toBe(false);
      expect(shownCategories(l)).toBeNull();
    }
  });

  it('holds only its cache’s items, as many as the cache says', () => {
    for (const l of all) {
      const cache = l.cache;
      if (!cache) throw new Error('no cache');
      const def = CACHES[cache];
      // An Armory may hold one unique weapon among its weapons.
      const allowed = new Set([
        ...cacheItems(def),
        ...(cache === 'armory' ? UNIQUE_ITEM_IDS : []),
        ...('guaranteed' in def ? def.guaranteed : []),
      ]);
      const total = l.hidden.items.reduce((sum, s) => sum + s.quantity, 0);
      expect(total).toBeGreaterThanOrEqual(def.amount.min);
      expect(total).toBeLessThanOrEqual(def.amount.max);
      for (const s of l.hidden.items) expect(allowed.has(s.item)).toBe(true);
    }
    // Every cache turns up.
    expect(new Set(all.map((l) => l.cache))).toEqual(new Set(CACHE_IDS));
  });

  it('puts exactly one Serum in every Field Hospital, and nowhere else', () => {
    const serums = (l: Location) => l.hidden.items.find((s) => s.item === 'serum')?.quantity ?? 0;
    for (const l of all) expect(serums(l)).toBe(l.cache === 'fieldHospital' ? 1 : 0);
    expect(all.some((l) => l.cache === 'fieldHospital')).toBe(true);
  });

  it('keeps fuel and weapon supplies apart from skill items', () => {
    const supplies = cacheItems(CACHES.supplyBunker);
    expect([...supplies].sort()).toEqual(['ammo', 'gasCan', 'projectiles', 'whetstone']);
    const books = cacheItems(CACHES.library);
    expect(books).toHaveLength(15);
    for (const id of books) expect(ITEMS[id].value).toBe(15);
  });

  it('stocks the Armory with Tier 2–5 weapons, never Tier 1', () => {
    const byTier = [0, 0, 0, 0, 0];
    for (const l of all.filter((x) => x.cache === 'armory')) {
      for (const s of l.hidden.items) {
        const d = ITEMS[s.item];
        if (d.category === 'weapon') byTier[d.tier - 1] = (byTier[d.tier - 1] ?? 0) + s.quantity;
      }
    }
    const [t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0] = byTier;
    expect(t2).toBeGreaterThan(t3);
    expect(t3).toBeGreaterThan(t4);
    expect(t4).toBeGreaterThan(0);
    expect(t5).toBeGreaterThan(0);
    expect(t1).toBe(0);
  });
});

describe('revealing a special location', () => {
  const special = all[0] as Location;

  it('names it after its cache and shows its categories', () => {
    const l = structuredClone(special);
    revealLocation(l, new Set());
    expect(l.scouted).toBe(true);
    expect(l.name).toBe(CACHES[l.cache ?? 'armory'].name);
    expect(shownCategories(l)).toEqual([CACHES[l.cache ?? 'armory'].category]);
  });

  it('keeps names unique', () => {
    const l = structuredClone(special);
    const name = CACHES[l.cache ?? 'armory'].name;
    revealLocation(l, new Set([name]));
    expect(l.name).toBe(`${name} 2`);
  });

  it('happens when a scout gets back, and survives a save', () => {
    const game = newGame('SPECIAL-SCOUT');
    let g: GameState = {
      ...game,
      base: { ...game.base, staticDefence: 100_000 },
      locations: [...game.locations, structuredClone(special)],
      missions: [
        { id: 'm1', kind: 'scout', locationId: special.id, humanIds: ['h1'], startedAtTurn: 0 },
      ],
    };
    expect(deserialize(serialize(g))).toEqual(g);
    for (let i = 0; i < 2 * special.distance + 1 && g.missions.length > 0; i++) g = resolveTurn(g);
    const after = g.locations.find((l) => l.id === special.id);
    expect(after?.scouted).toBe(true);
    expect(after?.name).toBe(CACHES[special.cache ?? 'armory'].name);
  });
});

describe('the weekly reroll', () => {
  it('adds the special location on top of 10 normal ones, even when one is kept', () => {
    const seed = SEEDS.find((s) => generateSpecialLocation(s, 3) && generateSpecialLocation(s, 2));
    if (!seed) throw new Error('no seed with two specials in a row');
    const game = newGame(seed);
    const week2 = structuredClone({ ...game, turnsElapsed: WEEK });
    refreshLocationsWeekly(week2);
    const kept = week2.locations.find(isSpecial);
    if (!kept) throw new Error('no special in week 2');
    const g: GameState = {
      ...week2,
      missions: [
        { id: 'm1', kind: 'visit', locationId: kept.id, humanIds: ['h1'], startedAtTurn: WEEK },
      ],
    };
    const week3 = structuredClone({ ...g, turnsElapsed: 2 * WEEK });
    refreshLocationsWeekly(week3);
    expect(week3.locations.filter((l) => !isSpecial(l))).toHaveLength(LOCATION_RULES.count);
    expect(week3.locations.filter(isSpecial).map((l) => l.id)).toEqual([
      specialLocationId(2),
      specialLocationId(3),
    ]);
    const names = week3.locations.map((l) => l.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('unique weapons in an Armory', () => {
  const armories = SEEDS.flatMap((seed) =>
    [2, 3, 4, 5, 6, 7, 8, 9].flatMap((week) => {
      const l = generateSpecialLocation(seed, week);
      return l?.cache === 'armory' ? [{ seed, week, l }] : [];
    }),
  );
  const uniquesIn = (l: Location) => l.hidden.items.filter((s) => UNIQUE_ITEM_IDS.includes(s.item));

  it('holds one, never more: in about half of Armories while all 9 are left', () => {
    for (const { l } of armories) expect(uniquesIn(l).length).toBeLessThanOrEqual(1);
    const withOne = armories.filter(({ l }) => uniquesIn(l).length === 1).length;
    expect(withOne / armories.length).toBeCloseTo(0.5, 1);
  });

  it('gets rarer as fewer are left: about 1 in 10 with only one left', () => {
    const lastOne = new Set(UNIQUE_ITEM_IDS.slice(1)); // all but the first are gone
    const rolled = armories.map(({ seed, week }) =>
      generateSpecialLocation(seed, week, new Set(), lastOne),
    );
    const withOne = rolled.filter((l) => l && uniquesIn(l).length === 1).length;
    expect(withOne / rolled.length).toBeCloseTo(0.1, 1);
  });

  it('scales the chance in a straight line from 50% (all 9 left) to 10% (one left)', () => {
    const chance = { allLeft: 0.5, oneLeft: 0.1 };
    expect(uniqueChance(chance, 9)).toBeCloseTo(0.5);
    expect(uniqueChance(chance, 5)).toBeCloseTo(0.3);
    expect(uniqueChance(chance, 1)).toBeCloseTo(0.1);
    expect(uniqueChance(chance, 0)).toBeCloseTo(0.1); // then a Tier 4 instead
    expect(CACHES.armory.uniqueChance).toEqual(chance);
  });

  it('never rolls an unavailable one; with none left, a random Tier 4 weapon instead', () => {
    const hits = armories.filter(({ l }) => uniquesIn(l).length === 1);
    for (const { seed, week, l } of hits.slice(0, 20)) {
      const unique = uniquesIn(l)[0]?.item;
      if (!unique) throw new Error('no unique');
      const again = generateSpecialLocation(seed, week, new Set(), new Set([unique]));
      expect(again?.hidden.items.some((s) => s.item === unique)).toBe(false);
      const none = generateSpecialLocation(seed, week, new Set(), new Set(UNIQUE_ITEM_IDS));
      if (!none) throw new Error('no Armory');
      expect(uniquesIn(none)).toEqual([]);
      // Same weapons but the last slot, which became a Tier 4.
      const count = (x: Location) => x.hidden.items.reduce((n, s) => n + s.quantity, 0);
      expect(count(none)).toBe(count(l));
      const tier4 = (x: Location) =>
        x.hidden.items.filter((s) => {
          const d = ITEMS[s.item];
          return d.category === 'weapon' && d.tier === 4;
        }).length;
      expect(tier4(none)).toBeGreaterThanOrEqual(tier4(l));
    }
  });

  it('is never rolled again once looted, wherever it ends up', () => {
    const hit = armories.find(({ l }) => uniquesIn(l).length === 1);
    if (!hit) throw new Error('no Armory with a unique');
    const unique = uniquesIn(hit.l)[0]?.item ?? 'lyudmila';
    const game = newGame(hit.seed);
    // Looted, then put down or sold: it's in no inventory now, but still gone.
    const owned = { ...game, uniquesLooted: [unique] };
    const next = structuredClone({ ...owned, turnsElapsed: (hit.week - 1) * WEEK });
    refreshLocationsWeekly(next);
    const special = next.locations.find(isSpecial);
    expect(special?.hidden.items.some((s) => s.item === unique)).toBe(false);
  });
});
