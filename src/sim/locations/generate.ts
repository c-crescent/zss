import {
  ITEM_CATEGORY_IDS,
  FINDABLE_ITEM_IDS,
  ITEMS,
  LOCATION_RULES,
  LOCATION_TYPE_IDS,
  LOCATION_TYPES,
  NPC_ATTITUDE_IDS,
  NPC_ATTITUDES,
  PLACE_NAMES,
  ZOMBIE_TIER_IDS,
  ZOMBIE_TIERS,
  categoryWeight,
  typeCategories,
  type ItemCategoryId,
  type ZombieTierId,
} from '@/content';
import { addItem, generateHuman, type InventoryStack } from '../humans';
import { distanceWeight, zombieWeight } from './difficulty';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import type { Location, LocationId, Npc } from './location';

/**
 * Generates `count` new locations for the start of `week`.
 *
 * Each location has its own random stream (`locations/week2/3`), so changing
 * how one is rolled, or how many are needed, doesn't reshuffle the others.
 *
 * The first locations are guaranteed: one of every distance and one of every
 * horde size (the two independent of each other, in a shuffled order that
 * depends only on the seed and week). Every other location rolls its distance
 * and horde size by weight, which drifts with the week (see difficulty.ts).
 *
 * `takenNames` are names already in use (survivors, NPCs, locations kept
 * from earlier weeks) so names stay unique.
 */
export function generateLocations(
  seed: string,
  week: number,
  count: number,
  takenNames: ReadonlySet<string> = new Set(),
): Location[] {
  const names = new Set(takenNames);
  const locations: Location[] = [];

  const { min, max } = LOCATION_RULES.distance;
  const guarantee = createRng(deriveSeed(seed, `${STREAMS.locations}/week${week}/guaranteed`));
  const distances = shuffle(
    guarantee,
    Array.from({ length: max - min + 1 }, (_, d) => min + d),
  );
  const hordes = shuffle(guarantee, [...ZOMBIE_TIER_IDS]);

  for (let i = 1; i <= count; i++) {
    const id: LocationId = `w${week}-${i}`;
    const rng = createRng(deriveSeed(seed, `${STREAMS.locations}/week${week}/${i}`));
    const location = generateLocation(id, week, rng, names, {
      distance: distances[i - 1],
      zombies: hordes[i - 1],
    });
    names.add(location.name);
    if (location.hidden.npc) {
      const { firstName, lastName } = location.hidden.npc.human.info;
      names.add(`${firstName} ${lastName}`);
    }
    locations.push(location);
  }
  return locations;
}

/** Rolls one location. Draws from `rng` only, in a fixed order. */
export function generateLocation(
  id: LocationId,
  week: number,
  rng: Rng,
  takenNames: ReadonlySet<string> = new Set(),
  /** Fixed values for this location (the guaranteed ones); the rolls are still drawn, so the other draws don't move. */
  forced: { distance?: number | undefined; zombies?: ZombieTierId | undefined } = {},
): Location {
  // Public details
  const type = rng.pick(LOCATION_TYPE_IDS);
  let name: string;
  let attempts = 0;
  do {
    name = `${rng.pick(PLACE_NAMES)} ${LOCATION_TYPES[type].name}`;
    attempts++;
  } while (takenNames.has(name) && attempts < 50);
  const { min, max } = LOCATION_RULES.distance;
  const rolledDistance = rng.pickWeighted(
    Array.from({ length: max - min + 1 }, (_, d) => min + d),
    (d) => distanceWeight(d, week),
  );
  const distance = forced.distance ?? rolledDistance;

  // Hidden: items, from a few of the categories this type can hold.
  const weight = (c: ItemCategoryId) => categoryWeight(type, c);
  const categories = pickSomeWeighted(
    rng,
    typeCategories(type),
    rng.int(LOCATION_RULES.categories.min, LOCATION_RULES.categories.max),
    weight,
  );
  const items = rollItems(rng, categories, weight, weekStartTurn(week));

  // Hidden: zombies, then maybe another survivor.
  const rolledZombies = rng.pickWeighted(ZOMBIE_TIER_IDS, (z) => zombieWeight(z, week));
  const zombies = forced.zombies ?? rolledZombies;
  let npc: Npc | null = null;
  if (ZOMBIE_TIERS[zombies].allowsNpc && rng.chance(LOCATION_RULES.npcChance)) {
    npc = {
      // Their own starting items, with food dated from this week (like the loot).
      human: generateHuman(`npc-${id}`, rng, new Set(takenNames), weekStartTurn(week)),
      attitude: rng.pickWeighted(NPC_ATTITUDE_IDS, (a) => NPC_ATTITUDES[a].weight),
    };
  }

  return { id, name, type, week, distance, scouted: false, hidden: { zombies, items, npc } };
}

/**
 * Rolls item stacks so that every chosen category is represented at least
 * once, then fills the remaining stacks from the chosen categories, the
 * more likely ones (by the location type's weights) more often.
 */
function rollItems(
  rng: Rng,
  categories: readonly ItemCategoryId[],
  weight: (category: ItemCategoryId) => number,
  turn: number,
): InventoryStack[] {
  const inCategory = (c: ItemCategoryId) =>
    FINDABLE_ITEM_IDS.filter((i) => ITEMS[i].category === c);
  const { itemStacks, itemQuantity } = LOCATION_RULES;
  const stackCount = Math.max(categories.length, rng.int(itemStacks.min, itemStacks.max));

  let items: InventoryStack[] = [];
  for (let i = 0; i < stackCount; i++) {
    const category = i < categories.length ? categories[i] : rng.pickWeighted(categories, weight);
    if (!category) continue;
    const item = rng.pick(inCategory(category));
    const quantity = rng.int(itemQuantity.min, itemQuantity.max);
    // Vehicles come one at a time; food starts its shelf life when the week begins.
    items = addItem(items, item, ITEMS[item].category === 'vehicle' ? 1 : quantity, turn);
  }
  return items;
}

/** GameState.turnsElapsed on the first morning of `week`. */
function weekStartTurn(week: number): number {
  return (week - 1) * DAYS_PER_WEEK * TURNS_PER_DAY;
}

/** `items` in random order. */
function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** `count` different entries from `items`, each pick weighted, in the order picked. */
function pickSomeWeighted<T>(
  rng: Rng,
  items: readonly T[],
  count: number,
  weight: (item: T) => number,
): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    const item = rng.pickWeighted(pool, weight);
    pool.splice(pool.indexOf(item), 1);
    picked.push(item);
  }
  return picked;
}

/** The item categories found at a location: public, derived from its hidden items. */
export function itemCategories(location: Pick<Location, 'hidden'>): ItemCategoryId[] {
  const present = new Set(location.hidden.items.map((s) => ITEMS[s.item].category));
  // In the order categories are listed in src/content/items/categories.ts.
  return ITEM_CATEGORY_IDS.filter((c) => present.has(c));
}

/** Public: whether there are signs of other survivors at a location. */
export function hasSignsOfSurvivors(location: Pick<Location, 'hidden'>): boolean {
  return location.hidden.npc !== null;
}
