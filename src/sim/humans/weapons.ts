import { itemDef, WEAPON_TYPES, type ItemDef, type WeaponTypeId } from '@/content';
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
