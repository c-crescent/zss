import { ITEMS } from '@/content';
import {
  categoryLabel,
  foodKind,
  formatDollars,
  middleAmount,
  restoresLabel,
  stackKey,
  tierTextClass,
} from './itemLabels';

describe('categoryLabel', () => {
  it('shows weapons by their type, everything else by category', () => {
    expect(categoryLabel(ITEMS.crowbar)).toBe('Melee');
    expect(categoryLabel(ITEMS.huntingBow)).toBe('Ranged');
    expect(categoryLabel(ITEMS.pistol)).toBe('Firearm');
    expect(categoryLabel(ITEMS.cannedBeans)).toBe('Food');
    expect(categoryLabel(ITEMS.wood)).toBe('Material');
    expect(categoryLabel(ITEMS.familySedan)).toBe('Vehicle');
    expect(categoryLabel(ITEMS.bandages)).toBe('Medicine');
    expect(categoryLabel(ITEMS.cookbook)).toBe('Consumable');
  });
});

describe('formatDollars', () => {
  it('adds a dollar sign and thousands separators', () => {
    expect(formatDollars(0)).toBe('$0');
    expect(formatDollars(18)).toBe('$18');
    expect(formatDollars(1500)).toBe('$1,500');
    expect(formatDollars(1234567)).toBe('$1,234,567');
  });
});

describe('stackKey', () => {
  it('tells apart identical stacks side by side, and stacks that differ', () => {
    const car = { item: 'familySedan' as const, quantity: 1, durability: 120 };
    expect(stackKey(car, 0)).not.toBe(stackKey(car, 1));
    expect(stackKey(car, 0)).not.toBe(stackKey({ ...car, durability: 119 }, 0));
    const food = { item: 'bread' as const, quantity: 2, expiresAtTurn: 16 };
    expect(stackKey(food, 0)).not.toBe(stackKey({ ...food, expiresAtTurn: 17 }, 0));
  });

  it('is stable for the same stack in the same place', () => {
    const rope = { item: 'cookbook' as const, quantity: 3 };
    expect(stackKey(rope, 2)).toBe(stackKey({ ...rope }, 2));
  });
});

describe('middleAmount', () => {
  it('starts in the middle of 1–max, rounding up, never below 1', () => {
    expect(middleAmount(0)).toBe(1);
    expect(middleAmount(1)).toBe(1);
    expect(middleAmount(2)).toBe(1);
    expect(middleAmount(5)).toBe(3);
    expect(middleAmount(10)).toBe(5);
    expect(middleAmount(99)).toBe(50);
  });
});

describe('foodKind and restoresLabel', () => {
  it('says what a food restores', () => {
    expect(foodKind(ITEMS.cannedSoup)).toBe('both');
    expect(foodKind(ITEMS.cannedBeans)).toBe('hunger');
    expect(foodKind(ITEMS.waterBottle)).toBe('thirst');
    expect(restoresLabel(ITEMS.cannedSoup)).toBe('+15 hunger, +10 thirst');
    expect(restoresLabel(ITEMS.cannedBeans)).toBe('+25 hunger');
    expect(restoresLabel(ITEMS.waterBottle)).toBe('+40 thirst');
  });
});

describe('tierTextClass', () => {
  it('colours weapon names by tier: Tier 1 plain, then green, blue, purple', () => {
    expect(tierTextClass('screwdriver')).toBeNull(); // Tier 1
    expect(tierTextClass('crowbar')).toBe('text-tier-2');
    expect(tierTextClass('compoundBow')).toBe('text-tier-3');
    expect(tierTextClass('assaultRifle')).toBe('text-tier-4');
    expect(tierTextClass('cannedBeans')).toBeNull();
  });
});
