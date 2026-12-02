import {
  ITEM_IDS,
  itemDef,
  WEAPON_TIERS,
  WEAPON_TYPES,
  type ItemDef,
  type ItemId,
  type WeaponTier,
  type WeaponTypeId,
} from '@/content';
import { skillValue } from './formulas';
import type { Human, InventoryStack } from './human';

/**
 * Equipped weapons. A survivor fights only with their equipped weapon (or
 * bare hands without one). At most one stack in an inventory is
 * `equipped`, and only a weapon with durability left can be.
 *
 * The weapon order (firearms, then ranged, then melee; highest damage
 * first; then by name) is also the inventory display order in
 * src/ui/sortItems.ts, which uses WEAPON_TYPE_ORDER.
 */

/** A copy of the stack without the equipped flag. */
export function unequipped(stack: InventoryStack): InventoryStack {
  const copy = { ...stack };
  delete copy.equipped;
  return copy;
}

/** Weapon types in order: firearms first. */
export const WEAPON_TYPE_ORDER: readonly WeaponTypeId[] = ['firearm', 'ranged', 'melee'];

type WeaponDef = Extract<ItemDef, { category: 'weapon' }>;

function weaponDef(stack: InventoryStack): WeaponDef | null {
  const def = itemDef(stack.item);
  return def.category === 'weapon' ? def : null;
}

/** A weapon's tier (1–4), or null if it isn't a weapon. */
export function weaponTier(item: ItemId): WeaponTier | null {
  const def = itemDef(item);
  return def.category === 'weapon' ? def.tier : null;
}

/** How many weapons each tier has (index 0 is Tier 1). */
const TIER_COUNTS = WEAPON_TIERS.map(
  (_, i) => ITEM_IDS.filter((id) => weaponTier(id) === i + 1).length,
);
const WEAPON_COUNT = TIER_COUNTS.reduce((a, b) => a + b, 0);
// Only tiers that have weapons share out the weight.
const TIER_WEIGHT_TOTAL = WEAPON_TIERS.reduce(
  (sum, t, i) => sum + ((TIER_COUNTS[i] ?? 0) > 0 ? t.findWeight : 0),
  0,
);

/**
 * How likely a weapon is to come up when weapons are rolled at random,
 * relative to other items: its tier's `findWeight` shared between that
 * tier's weapons, scaled so weapons average 1. So a random weapon is 4 : 3 :
 * 2 : 1 Tier 1 to 4 however many each tier has, and in a pool mixed with
 * other items (weight 1) weapons as a whole come up as often as before.
 * Not a weapon: 1.
 */
export function weaponFindWeight(item: ItemId): number {
  const tier = weaponTier(item);
  if (tier === null) return 1;
  const count = TIER_COUNTS[tier - 1] ?? 1;
  const share = WEAPON_TIERS[tier - 1]?.findWeight ?? 0;
  return (share / count) * (WEAPON_COUNT / TIER_WEIGHT_TOTAL);
}

/** True for a weapon that can still be used (durability above 0). */
export function isUsableWeapon(stack: InventoryStack): boolean {
  const def = weaponDef(stack);
  return def !== null && (stack.durability ?? def.durability) > 0;
}

/** Weapon order: type (firearms first), then damage (highest first), then name. */
export function compareWeapons(a: InventoryStack, b: InventoryStack): number {
  const da = weaponDef(a);
  const db = weaponDef(b);
  if (!da || !db) return 0;
  return (
    WEAPON_TYPE_ORDER.indexOf(da.weaponType) - WEAPON_TYPE_ORDER.indexOf(db.weaponType) ||
    db.damage - da.damage ||
    da.name.localeCompare(db.name)
  );
}

/**
 * The inventory with its equipped weapon sorted out: a broken or non-weapon
 * stack is never equipped, only the first equipped one counts, and if none
 * is equipped the first usable weapon in weapon order is (so the first
 * weapon a survivor gets, or the next one when theirs breaks, is equipped).
 */
export function ensureEquipped(inventory: readonly InventoryStack[]): InventoryStack[] {
  let found = false;
  const items = inventory.map((s) => {
    const keep = s.equipped === true && !found && isUsableWeapon(s);
    if (keep) found = true;
    return keep || !s.equipped ? s : unequipped(s);
  });
  if (found) return items;
  const pick = items
    .map((stack, index) => ({ stack, index }))
    .filter(({ stack }) => isUsableWeapon(stack))
    .sort((a, b) => compareWeapons(a.stack, b.stack) || a.index - b.index)[0];
  if (!pick) return items;
  return items.map((s, i) => (i === pick.index ? { ...s, equipped: true as const } : s));
}

/** A survivor's equipped weapon stack (usable), if any. */
export function equippedWeapon(human: Pick<Human, 'inventory'>): InventoryStack | undefined {
  return human.inventory.find((s) => s.equipped === true && isUsableWeapon(s));
}

/**
 * A weapon's damage for this survivor: its base damage + their skill with
 * that kind of weapon. This is also their fight score with it.
 */
export function weaponDamage(
  human: Pick<Human, 'attributes' | 'trainedSkills'>,
  stack: InventoryStack,
): { base: number; skill: number; total: number } | null {
  const def = weaponDef(stack);
  if (!def) return null;
  const skill = skillValue(human, WEAPON_TYPES[def.weaponType].skill);
  return { base: def.damage, skill, total: def.damage + skill };
}
