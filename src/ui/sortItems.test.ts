import { ITEMS, type ItemId } from '@/content';
import { addItem, addStack, type InventoryStack } from '@/sim';
import { sortInventory } from './sortItems';

const names = (inv: readonly InventoryStack[]) =>
  sortInventory(inv).map(({ stack }) => ITEMS[stack.item].name);

/** An inventory with these items, added in this (deliberately jumbled) order. */
const inventoryOf = (...items: ItemId[]) =>
  items.reduce<InventoryStack[]>((inv, item) => addItem(inv, item), []);

describe('sortInventory', () => {
  it('orders by group: firearm, ranged, melee, medicine, food, vehicle, resource', () => {
    const inv = inventoryOf(
      'cookbook',
      'familySedan',
      'bread',
      'bandages',
      'crowbar',
      'huntingBow',
      'pistol',
    );
    // (bread restores hunger only)
    expect(names(inv)).toEqual([
      'Pistol',
      'Hunting Bow',
      'Crowbar',
      'Bandages',
      'Loaf of Bread',
      'Hondai Accolade (family sedan)',
      'Cookbook',
    ]);
  });

  it('puts higher-damage weapons first within a weapon type', () => {
    const inv = inventoryOf('kitchenKnife', 'crowbar', 'baseballBat'); // 8, 15, 12 damage
    expect(names(inv)).toEqual(['Crowbar', 'Baseball Bat', 'Kitchen Knife']);
  });

  it('lists food restoring both first, then hunger, then thirst, each by amount', () => {
    const inv = inventoryOf(
      'waterBottle', // thirst 30
      'freshApples', // hunger 8
      'fruitJuice', // both: 5 + 20 = 25
      'cannedBeans', // hunger 25
      'energyBar', // hunger 10
      'cannedSoup', // both: 15 + 10 = 25
      'bread', // hunger 15
    );
    expect(names(inv)).toEqual([
      'Canned Soup', // both, 25 (tied with juice: alphabetical)
      'Fruit Juice', // both, 25
      'Canned Beans', // hunger 25
      'Loaf of Bread', // hunger 15
      'Energy Bar', // hunger 10
      'Fresh Apples', // hunger 8
      'Water Bottle', // thirst 30
    ]);
  });

  it('breaks ties alphabetically', () => {
    expect(names(inventoryOf('painkillers', 'firstAidKit', 'antiseptic', 'bandages'))).toEqual([
      'Antiseptic',
      'Bandages',
      'First Aid Kit',
      'Painkillers',
    ]);
    // Consumables before materials, each alphabetical.
    expect(names(inventoryOf('wood', 'reactionDrillCards', 'cookbook', 'components'))).toEqual([
      'Cookbook',
      'Reaction Drill Cards',
      'Components',
      'Wood',
    ]);
  });

  it('keeps identical items in their stored order', () => {
    const worn = { item: 'crowbar' as const, quantity: 1, durability: 10 };
    const inv = addStack(addItem([], 'crowbar'), worn);
    expect(sortInventory(inv).map(({ stack }) => stack.durability)).toEqual([100, 10]);
  });

  it('remembers where each stack is stored, for actions like moving items', () => {
    const inv = inventoryOf('cookbook', 'pistol');
    expect(sortInventory(inv)).toEqual([
      { stack: inv[1], index: 1 },
      { stack: inv[0], index: 0 },
    ]);
  });
});
