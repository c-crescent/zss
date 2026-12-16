import {
  ITEM_CATEGORIES,
  ITEMS,
  itemDef,
  WEAPON_TYPES,
  type FoodItemDef,
  type ItemDef,
  type ItemId,
  type WeaponTier,
} from '@/content';
import { equippedWeapon, type Human, type InventoryStack } from '@/sim';

/** Category tag text, e.g. "Food". Weapons show just their type: "Melee", "Ranged", "Firearm". */
export function categoryLabel(def: ItemDef): string {
  return def.category === 'weapon'
    ? WEAPON_TYPES[def.weaponType].name
    : ITEM_CATEGORIES[def.category].name;
}

// Full class names so Tailwind can find them. Tier 1 keeps the usual colour.
const TIER_TEXT: Record<WeaponTier, string | null> = {
  1: null,
  2: 'text-tier-2',
  3: 'text-tier-3',
  4: 'text-tier-4',
  5: 'text-tier-5',
};

/** The colour class for a weapon's name by its tier (green, blue, purple, gold), or null (Tier 1, not a weapon). */
export function tierTextClass(item: ItemId): string | null {
  const def = itemDef(item);
  return def.category === 'weapon' ? TIER_TEXT[def.tier] : null;
}

/** The name of the weapon a survivor has equipped, or "Bare fists". */
export function equippedWeaponName(human: Human): string {
  const weapon = equippedWeapon(human);
  return weapon ? itemDef(weapon.item).name : 'Bare fists';
}

/** "$1,500" */
export function formatDollars(n: number): string {
  return `$${n.toLocaleString('en-US')}`;
}

/**
 * React key for a stack in a list. Includes its position, because identical
 * stacks can sit side by side (e.g. two brand-new cars at a location).
 */
export function stackKey(stack: InventoryStack, index: number): string {
  return `${index}:${stack.item}@${stack.expiresAtTurn ?? ''}@${stack.durability ?? ''}`;
}

/** A food stack this close to spoiling (in turns) is shown as a warning. */
export const SPOILING_SOON_TURNS = 4;

/** Where the amount slider starts when moving items: the middle of 1–max. */
export function middleAmount(max: number): number {
  return Math.max(1, Math.ceil(max / 2));
}

/** Whether a food restores both hunger and thirst, or just one. */
export function foodKind(def: FoodItemDef): 'both' | 'hunger' | 'thirst' {
  const { hunger, thirst } = def.restores;
  if (hunger && thirst) return 'both';
  return hunger ? 'hunger' : 'thirst';
}

/** What a food restores, e.g. "+15 hunger, +10 thirst". */
export function restoresLabel(def: FoodItemDef): string {
  const parts: string[] = [];
  if (def.restores.hunger) parts.push(`+${def.restores.hunger} hunger`);
  if (def.restores.thirst) parts.push(`+${def.restores.thirst} thirst`);
  return parts.join(', ');
}

/** "Crowbar, Bandages ×2": each item once, with a count when there's more than one. */
export function itemList(stacks: readonly InventoryStack[]): string {
  const counts = new Map<InventoryStack['item'], number>();
  for (const s of stacks) counts.set(s.item, (counts.get(s.item) ?? 0) + s.quantity);
  return [...counts]
    .map(([item, n]) => (n > 1 ? `${ITEMS[item].name} ×${n}` : ITEMS[item].name))
    .join(', ');
}
