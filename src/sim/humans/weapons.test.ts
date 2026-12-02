import { addItem } from './inventory';
import { ITEM_IDS, ITEMS } from '@/content';
import {
  compareWeapons,
  ensureEquipped,
  equippedWeapon,
  weaponDamage,
  weaponFindWeight,
  weaponTier,
} from './weapons';
import type { InventoryStack } from './human';
import { InventorySchema } from './schema';
import { newGame } from '../newGame';

const names = (inv: InventoryStack[]) => inv.map((s) => s.item);
const equippedItem = (inv: InventoryStack[]) => equippedWeapon({ inventory: inv })?.item;

describe('equipping weapons', () => {
  it('equips the first usable weapon in weapon order when none is', () => {
    // Melee and a firearm: firearms come first.
    const inv = ensureEquipped(addItem(addItem(addItem([], 'cookbook'), 'crowbar'), 'pistol'));
    expect(equippedItem(inv)).toBe('pistol');
    expect(inv.filter((s) => s.equipped)).toHaveLength(1);
  });

  it('keeps the weapon already equipped, even a weaker one', () => {
    const inv = addItem(addItem([], 'crowbar'), 'pistol').map((s) =>
      s.item === 'crowbar' ? { ...s, equipped: true as const } : s,
    );
    expect(equippedItem(ensureEquipped(inv))).toBe('crowbar');
  });

  it('never equips a broken weapon, moving on to the next', () => {
    const inv: InventoryStack[] = [
      { item: 'pistol', quantity: 1, durability: 0, equipped: true },
      { item: 'crowbar', quantity: 1, durability: 50 },
    ];
    const next = ensureEquipped(inv);
    expect(next[0]?.equipped).toBeUndefined();
    expect(equippedItem(next)).toBe('crowbar');
    expect(ensureEquipped([{ item: 'pistol', quantity: 1, durability: 0 }])[0]?.equipped).toBe(
      undefined,
    );
  });

  it('orders weapons: firearms, ranged, melee; higher damage first', () => {
    const inv = addItem(addItem(addItem([], 'kitchenKnife'), 'crowbar'), 'pistol');
    expect(names([...inv].sort(compareWeapons))).toEqual(['pistol', 'crowbar', 'kitchenKnife']);
  });

  it('is base damage + the survivor’s skill with that kind of weapon', () => {
    const human = newGame('WEAPONS').humans[0];
    if (!human) throw new Error('no human');
    const crowbar = addItem([], 'crowbar')[0];
    if (!crowbar) throw new Error('no crowbar');
    const dmg = weaponDamage(human, crowbar);
    expect(dmg?.base).toBe(15);
    expect(dmg?.total).toBe(15 + (dmg?.skill ?? 0));
  });

  it('saves: only weapons can be equipped, and only one', () => {
    const two: InventoryStack[] = ensureEquipped(addItem(addItem([], 'crowbar'), 'pistol'));
    expect(InventorySchema.safeParse(two).success).toBe(true);
    expect(InventorySchema.safeParse(two.map((s) => ({ ...s, equipped: true }))).success).toBe(
      false,
    );
    expect(
      InventorySchema.safeParse([{ item: 'cookbook', quantity: 1, equipped: true }]).success,
    ).toBe(false);
  });
});

describe('weaponFindWeight', () => {
  const weapons = ITEM_IDS.filter((id) => ITEMS[id].category === 'weapon');

  it('averages 1 over the weapons, and is 1 for anything else', () => {
    const sum = weapons.reduce((s, id) => s + weaponFindWeight(id), 0);
    expect(sum / weapons.length).toBeCloseTo(1);
    expect(weaponFindWeight('cannedBeans')).toBe(1);
  });

  it('shares 4 : 3 : 2 : 1 between Tiers 1–4, leaving out the empty Tier 5', () => {
    const share = (tier: number) =>
      weapons
        .filter((id) => weaponTier(id) === tier)
        .reduce((s, id) => s + weaponFindWeight(id), 0);
    const total = [1, 2, 3, 4, 5].reduce((s, t) => s + share(t), 0);
    expect([1, 2, 3, 4, 5].map((t) => share(t) / total)).toEqual([
      expect.closeTo(0.4),
      expect.closeTo(0.3),
      expect.closeTo(0.2),
      expect.closeTo(0.1),
      0,
    ]);
  });
});
