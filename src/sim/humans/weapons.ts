import {
  FINDABLE_ITEM_IDS,
  itemDef,
  WEAPON_TIERS,
  WEAPON_TYPES,
  type ItemDef,
  type ItemId,
  type SkillId,
  type WeaponTier,
  type WeaponTypeId,
} from '@/content';
import { isDaytime } from '../time';
import { skillValue, statMax } from './formulas';
import { traitMod } from './traits';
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

export type WeaponDef = Extract<ItemDef, { category: 'weapon' }>;

function weaponDef(stack: InventoryStack): WeaponDef | null {
  const def = itemDef(stack.item);
  return def.category === 'weapon' ? def : null;
}

/** Whether a weapon is a Unique (Tier 5) one. */
export const isUniqueWeapon = (def: WeaponDef): boolean => def.tier === WEAPON_TIERS.length;

/**
 * How much stronger a Unique weapon's special effects are in this survivor's
 * hands (Chosen One: 1.5), 1 for any other weapon or survivor.
 */
export function uniqueScale(human: Pick<Human, 'traits'>, def: WeaponDef): number {
  if (!isUniqueWeapon(def)) return 1;
  return 1 + traitMod(human, 'uniqueBonus') / 100;
}

/** A weapon's tier (1–4), or null if it isn't a weapon. */
export function weaponTier(item: ItemId): WeaponTier | null {
  const def = itemDef(item);
  return def.category === 'weapon' ? def.tier : null;
}

// Weapons that can be rolled at random (not the uniques).
const WEAPON_IDS = FINDABLE_ITEM_IDS.filter((id) => weaponTier(id) !== null);

/** How many weapons of each type each tier has: `${type}/${tier}` → count. */
const TIER_COUNTS = new Map<string, number>();
for (const id of WEAPON_IDS) {
  const def = itemDef(id);
  if (def.category !== 'weapon') continue;
  const key = `${def.weaponType}/${def.tier}`;
  TIER_COUNTS.set(key, (TIER_COUNTS.get(key) ?? 0) + 1);
}

/**
 * A weapon's share when weapons are rolled by tier: `tierWeights[tier − 1]`
 * shared between the weapons of that tier and weapon type. So among the
 * weapons of one type the tiers come up in the ratio of `tierWeights`,
 * however many weapons each has, and a tier a type has no weapons in drops
 * out for that type. 0 for anything that isn't a weapon.
 */
export function weaponWeightByTier(item: ItemId, tierWeights: readonly number[]): number {
  const def = itemDef(item);
  if (def.category !== 'weapon') return 0;
  const count = TIER_COUNTS.get(`${def.weaponType}/${def.tier}`) ?? 0;
  return count > 0 ? (tierWeights[def.tier - 1] ?? 0) / count : 0;
}

const FIND_WEIGHTS = WEAPON_TIERS.map((t) => t.findWeight);
// Scales the weights so they average 1 over all weapons.
const FIND_SCALE =
  WEAPON_IDS.length / WEAPON_IDS.reduce((sum, id) => sum + weaponWeightByTier(id, FIND_WEIGHTS), 0);

/**
 * How likely a weapon is to come up when weapons are rolled at random,
 * relative to other items: weaponWeightByTier with the tiers' `findWeight`s
 * (Tier 1–4 at 4 : 3 : 2 : 1 within each weapon type; unique Tier 5 0), scaled so
 * weapons average 1, so in a pool mixed with other items (weight 1) weapons
 * as a whole come up as often as before. Not a weapon: 1.
 */
export function weaponFindWeight(item: ItemId): number {
  if (weaponTier(item) === null) return 1;
  return weaponWeightByTier(item, FIND_WEIGHTS) * FIND_SCALE;
}

/**
 * A survivor's Luck as it counts everywhere Luck matters (horde alerts and
 * fleeing, dodging, recruiting, cooking, training): their Luck attribute
 * plus their equipped weapon's `luckBonus`, with no maximum.
 */
export function effectiveLuck(human: Pick<Human, 'attributes' | 'inventory' | 'traits'>): number {
  const weapon = equippedWeapon(human);
  const def = weapon ? weaponDef(weapon) : null;
  const bonus = def ? Math.round((def.luckBonus ?? 0) * uniqueScale(human, def)) : 0;
  return human.attributes.luck + bonus;
}

/**
 * A survivor's skill as it counts where the group's checks use it (Stealth
 * against alerting a horde, Charm and Intimidate with other survivors): the
 * skill itself plus their equipped weapon's `skillBonus` for it, up to the
 * skill maximum (100). A trait's bonus doesn't count towards that maximum.
 */
export function effectiveSkill(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory'>,
  skill: SkillId,
): number {
  const weapon = equippedWeapon(human);
  const def = weapon ? weaponDef(weapon) : null;
  const bonus = def ? Math.round((def.skillBonus?.[skill] ?? 0) * uniqueScale(human, def)) : 0;
  return skillValue(human, skill, bonus);
}

/**
 * Restores health to a survivor who fights this turn with a weapon that
 * heals (`healPerFight`), up to their maximum (mutates `human`). Returns how
 * much they got back (0 without such a weapon, or at full health). Call it
 * before the fight wears the weapon out, while it's still equipped.
 */
export function healFromFighting(human: Human): number {
  const weapon = equippedWeapon(human);
  const def = weapon ? weaponDef(weapon) : null;
  const heal = def ? Math.round((def.healPerFight ?? 0) * uniqueScale(human, def)) : 0;
  if (heal === 0) return 0;
  const before = human.stats.health;
  human.stats.health = Math.min(statMax(human, 'health'), before + heal);
  return human.stats.health - before;
}

/**
 * How much of a hunger or thirst loss of `drain` a survivor takes this turn:
 * all of it, or with an equipped weapon that has a `needsDrainMultiplier`
 * (Bird of Prey: 0.5) only that fraction on average. Stats are whole
 * numbers, so the fraction is shared out over turns (a drain of 7 at 0.5
 * costs 3, then 4, then 3…), never losing or gaining a point over time.
 */
export function needsDrain(
  human: Pick<Human, 'inventory' | 'traits'>,
  drain: number,
  turn: number,
): number {
  const weapon = equippedWeapon(human);
  const def = weapon ? weaponDef(weapon) : null;
  // Chosen One makes a Unique weapon's saving bigger (0.5 → 0.25 at +50%).
  const saved = 1 - (def?.needsDrainMultiplier ?? 1);
  const multiplier = def ? Math.max(0, 1 - saved * uniqueScale(human, def)) : 1;
  if (multiplier === 1) return drain;
  const through = (t: number) => Math.floor(drain * multiplier * t + 1e-9);
  return through(turn + 1) - through(turn);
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

/** What decides a weapon's damage besides the weapon: when it's used, and who by. Each part is optional. */
export interface DamageContext {
  /** The turn (day or night). */
  turn?: number | undefined;
  /** The wielder's age. */
  age?: number | undefined;
  /** The wielder's trauma. */
  trauma?: number | undefined;
  /** How much stronger a Unique weapon's effects are for them (1 = not at all). */
  unique?: number | undefined;
  /** The wielder's trait changes to melee and firearm damage, in percent. */
  meleePercent?: number | undefined;
  firearmPercent?: number | undefined;
}

/** The context for `human` using a weapon at `turn`. */
export const damageContext = (
  human: Pick<Human, 'info' | 'stats' | 'traits'>,
  turn?: number,
): DamageContext => ({
  turn,
  age: human.info.age,
  trauma: human.stats.trauma,
  unique: 1 + traitMod(human, 'uniqueBonus') / 100,
  meleePercent: traitMod(human, 'meleeDamage'),
  firearmPercent: traitMod(human, 'firearmDamage'),
});

/**
 * The parts of a weapon's damage in `context`: `day` multiplies its `damage`
 * (1 when it doesn't apply: `dayDamageMultiplier` by day, see isDaytime),
 * `trauma` (`damagePerTrauma` × the wielder's trauma) and `age` (+1 per
 * `ageDamageYears` years, rounded down) are added after, and `percent` is
 * the wielder's trait change to damage with this kind of weapon (Heavy Hitter,
 * Trigger Happy). A Unique weapon's day, trauma and age parts are stronger
 * for a Chosen One.
 */
export function damageFactors(
  def: WeaponDef,
  context: DamageContext = {},
): { day: number; trauma: number; age: number; percent: number } {
  const { turn, age, trauma } = context;
  const byDay = turn !== undefined && isDaytime(turn);
  const scale = isUniqueWeapon(def) ? (context.unique ?? 1) : 1;
  const day = byDay ? (def.dayDamageMultiplier ?? 1) : 1;
  return {
    day: 1 + (day - 1) * scale,
    trauma: Math.round((def.damagePerTrauma ?? 0) * (trauma ?? 0) * scale),
    age:
      def.ageDamageYears !== undefined && age !== undefined
        ? Math.floor((age / def.ageDamageYears) * scale)
        : 0,
    percent:
      (def.weaponType === 'melee' ? context.meleePercent : 0) ||
      (def.weaponType === 'firearm' ? context.firearmPercent : 0) ||
      0,
  };
}

/** A weapon's damage in `context`: `damage` × the day multiplier + the trauma and age bonuses, then the wielder's trait change (see damageFactors). */
export function damageAt(def: WeaponDef, context: DamageContext = {}): number {
  const f = damageFactors(def, context);
  const raw = def.damage * f.day + f.trauma + f.age;
  return f.percent === 0 ? raw : Math.round((raw * (100 + f.percent)) / 100);
}

/**
 * A weapon's damage for this survivor: its damage (at `turn`, in their
 * hands: their age and trauma count, see damageAt) + their skill with that kind of weapon. This is also their fight score
 * with it (before night's penalty).
 */
export function weaponDamage(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'info' | 'stats'>,
  stack: InventoryStack,
  turn?: number,
): { base: number; skill: number; total: number } | null {
  const def = weaponDef(stack);
  if (!def) return null;
  const skill = skillValue(human, WEAPON_TYPES[def.weaponType].skill);
  const base = damageAt(def, damageContext(human, turn));
  return { base, skill, total: base + skill };
}
