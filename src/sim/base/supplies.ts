import {
  BASE_STARTING_SUPPLIES,
  CONSTRUCTION_MATERIALS,
  FINDABLE_ITEM_IDS,
  ITEMS,
  FACILITY_EFFECTS,
  STARTING_PACKAGE_IDS,
  STARTING_PACKAGE_RULES,
  STARTING_PACKAGES,
  itemDef,
  type ConstructionMaterial,
  type FacilityId,
  type ItemId,
  type StartingPackageDef,
  type StartingPackageId,
} from '@/content';
import {
  addItem,
  fullName,
  generateHuman,
  weaponFindWeight,
  type Human,
  type InventoryStack,
} from '../humans';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';

/**
 * What the base starts a run with (numbers in src/content/base/starting.ts):
 *   - startingBaseInventory(): every run's own supplies, rolled from the seed
 *   - startingPackageOffer(): the packages the player picks one of, after
 *     recruiting their group
 *   - rollStartingPackage(): what a package holds for this seed
 * Everything here is rolled from the seed alone, so the recruit screen can
 * show a package's exact contents before the run starts.
 */

const ofCategory = (category: string) =>
  FINDABLE_ITEM_IDS.filter((id) => ITEMS[id].category === category);

/** Foods that mainly restore hunger (at least as much as thirst), and those that mainly restore thirst. */
function foodsBy(need: 'hunger' | 'thirst'): ItemId[] {
  return ofCategory('food').filter((id) => {
    const def = itemDef(id);
    if (def.category !== 'food') return false;
    const hunger = def.restores.hunger ?? 0;
    const thirst = def.restores.thirst ?? 0;
    return need === 'hunger' ? hunger >= thirst : thirst > hunger;
  });
}

/**
 * `count` different items from `pool`, in random order, preferring ones not
 * in `avoid` (and only falling back to those when the rest run out). Weapons
 * are weighted by tier (weaponFindWeight); everything else is equally likely.
 */
function pickDifferent(
  rng: Rng,
  pool: readonly ItemId[],
  count: number,
  avoid: ReadonlySet<ItemId> = new Set(),
): ItemId[] {
  const fresh = pool.filter((id) => !avoid.has(id));
  const rest = pool.filter((id) => avoid.has(id));
  const picked: ItemId[] = [];
  for (const source of [fresh, rest]) {
    while (picked.length < count && source.length > 0) {
      const item = rng.pickWeighted(source, weaponFindWeight);
      source.splice(source.indexOf(item), 1);
      picked.push(item);
    }
  }
  return picked;
}

/**
 * `total` units of construction materials: `minEach` of each, the rest one by
 * one at random, weighted by each material's `findWeight`.
 */
function spreadMaterials(
  rng: Rng,
  total: number,
  minEach: number,
): Record<ConstructionMaterial, number> {
  const amounts = Object.fromEntries(CONSTRUCTION_MATERIALS.map((m) => [m, minEach])) as Record<
    ConstructionMaterial,
    number
  >;
  for (let i = minEach * CONSTRUCTION_MATERIALS.length; i < total; i++) {
    amounts[rng.pickWeighted(CONSTRUCTION_MATERIALS, (m) => ITEMS[m].findWeight)] += 1;
  }
  return amounts;
}

function addAll(inventory: InventoryStack[], items: readonly ItemId[]): InventoryStack[] {
  return items.reduce((inv, item) => addItem(inv, item, 1, 0), inventory);
}

function addMaterials(
  inventory: InventoryStack[],
  amounts: Record<ConstructionMaterial, number>,
): InventoryStack[] {
  return CONSTRUCTION_MATERIALS.reduce(
    (inv, m) => (amounts[m] > 0 ? addItem(inv, m, amounts[m], 0) : inv),
    inventory,
  );
}

/**
 * The base's own starting supplies, the same for every run of a seed:
 * different weapons, medicines, hunger foods and thirst foods (1 each), then
 * construction materials (from their own `base/materials` stream).
 */
export function startingBaseInventory(seed: string): InventoryStack[] {
  const rng = createRng(deriveSeed(seed, STREAMS.base));
  const s = BASE_STARTING_SUPPLIES;
  let inventory = addAll(
    [],
    [
      ...pickDifferent(rng, ofCategory('weapon'), s.weapons),
      ...pickDifferent(rng, ofCategory('medicine'), s.medicines),
      ...pickDifferent(rng, foodsBy('hunger'), s.hungerFoods),
      ...pickDifferent(rng, foodsBy('thirst'), s.thirstFoods),
    ],
  );
  const materialsRng = createRng(deriveSeed(seed, `${STREAMS.base}/materials`));
  inventory = addMaterials(
    inventory,
    spreadMaterials(materialsRng, s.materials.total, s.materials.minEach),
  );
  return inventory;
}

/** The packages offered for this seed (STARTING_PACKAGE_RULES.offered of them), in list order. */
export function startingPackageOffer(seed: string): StartingPackageId[] {
  const rng = createRng(deriveSeed(seed, STREAMS.packages));
  const pool = [...STARTING_PACKAGE_IDS];
  const chosen = new Set<StartingPackageId>();
  while (chosen.size < STARTING_PACKAGE_RULES.offered && pool.length > 0) {
    const [id] = pool.splice(rng.int(0, pool.length - 1), 1);
    if (id) chosen.add(id);
  }
  return STARTING_PACKAGE_IDS.filter((id) => chosen.has(id));
}

/** What a starting package holds for one seed. */
export interface StartingPackage {
  /** Goes into base storage. */
  items: InventoryStack[];
  /** Built from the start. */
  facilities: FacilityId[];
  /** Level of each of those facilities (1 unless the package says more). */
  levels: Partial<Record<FacilityId, number>>;
  /** Join the group (they get their h-ids, after the recruits, in startingGroup). */
  survivors: Human[];
}

/**
 * Rolls package `id` for `seed`, from its own stream (`packages/<id>`).
 * Random items avoid `baseItems` (what the base already has) where they can;
 * an extra survivor gets a name not in `takenNames`.
 */
export function rollStartingPackage(
  seed: string,
  id: StartingPackageId,
  baseItems: readonly ItemId[] = [],
  takenNames: ReadonlySet<string> = new Set(),
): StartingPackage {
  const def: StartingPackageDef = STARTING_PACKAGES[id];
  const rng = createRng(deriveSeed(seed, `${STREAMS.packages}/${id}`));
  const avoid = new Set(baseItems);

  const fixed = Object.entries(def.items ?? {}).flatMap(([item, n]) =>
    Array.from({ length: n ?? 0 }, () => item as ItemId),
  );
  let items = addAll(
    [],
    [
      ...fixed,
      ...pickDifferent(rng, ofCategory('vehicle'), def.vehicles ?? 0, avoid),
      ...pickDifferent(rng, ofCategory('weapon'), def.weapons ?? 0, avoid),
      ...pickDifferent(rng, ofCategory('medicine'), def.medicines ?? 0, avoid),
      ...pickDifferent(rng, ofCategory('food'), def.foods ?? 0, avoid),
      ...pickDifferent(rng, FACILITY_EFFECTS.garden.crops, def.vegetables ?? 0, avoid),
    ],
  );
  if (def.materials) items = addMaterials(items, spreadMaterials(rng, def.materials, 0));

  const names = new Set(takenNames);
  const survivors = Array.from({ length: def.survivors ?? 0 }, (_, i) => {
    const humanId = `extra${i + 1}`;
    const human = generateHuman(
      humanId,
      createRng(deriveSeed(seed, `${STREAMS.survivors}/${humanId}`)),
      names,
    );
    names.add(fullName(human));
    return human;
  });

  const facilities = [...(def.facilities ?? [])];
  const wanted: Partial<Record<FacilityId, number>> = def.facilityLevels ?? {};
  const levels = Object.fromEntries(facilities.map((f) => [f, wanted[f] ?? 1]));
  return { items, facilities, levels, survivors };
}
