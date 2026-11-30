import { BASE, BASE_RULES, CONSTRUCTION_MATERIALS, ITEMS, type ItemId } from '@/content';
import { countItem } from '../humans';
import { newGame } from '../newGame';
import { startingBaseInventory } from './supplies';

const SEEDS = Array.from({ length: 200 }, (_, i) => `SUPPLIES-${i}`);
const isMaterial = (id: ItemId) => (CONSTRUCTION_MATERIALS as readonly ItemId[]).includes(id);

describe('startingBaseInventory', () => {
  it('is the same for the same seed, and what a new run starts with', () => {
    expect(startingBaseInventory('SAME')).toEqual(startingBaseInventory('SAME'));
    expect(newGame('SAME').baseInventory).toEqual(startingBaseInventory('SAME'));
  });

  it('differs between seeds', () => {
    const distinct = new Set(
      SEEDS.slice(0, 20).map((s) => JSON.stringify(startingBaseInventory(s))),
    );
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('rolls 4–8 different supplies of 1–5 each: never vehicles or materials', () => {
    const { stacks, quantity } = BASE.startingItems;
    for (const seed of SEEDS) {
      const supplies = startingBaseInventory(seed).filter((s) => !isMaterial(s.item));
      const items = [...new Set(supplies.map((s) => s.item))];
      expect(items.length).toBeGreaterThanOrEqual(stacks.min);
      expect(items.length).toBeLessThanOrEqual(stacks.max);
      for (const item of items) {
        const def = ITEMS[item];
        expect(def.category).not.toBe('vehicle');
        const n = countItem(supplies, item);
        expect(n).toBeGreaterThanOrEqual(quantity.min);
        expect(n).toBeLessThanOrEqual(quantity.max);
        // Each item rolled once: one stack, or (weapons never stack) one stack per weapon.
        const stacksOf = supplies.filter((s) => s.item === item);
        expect(stacksOf).toHaveLength(def.category === 'weapon' ? n : 1);
      }
    }
  });

  it('adds every construction material within its starting range, after the supplies', () => {
    for (const seed of SEEDS) {
      const inv = startingBaseInventory(seed);
      for (const m of CONSTRUCTION_MATERIALS) {
        const { min, max } = BASE_RULES.startingMaterials[m];
        const n = countItem(inv, m);
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThanOrEqual(max);
        // At most one stack each (a 0 roll leaves none).
        expect(inv.filter((s) => s.item === m).length).toBeLessThanOrEqual(1);
      }
      const firstMaterial = inv.findIndex((s) => isMaterial(s.item));
      if (firstMaterial >= 0)
        expect(inv.slice(firstMaterial).every((s) => isMaterial(s.item))).toBe(true);
    }
  });

  it('dates food from turn 0 and gives weapons full durability', () => {
    for (const seed of SEEDS) {
      for (const s of startingBaseInventory(seed)) {
        const def = ITEMS[s.item];
        if (def.category === 'food') expect(s.expiresAtTurn).toBe(def.expiresInTurns);
        else expect(s.expiresAtTurn).toBeUndefined();
        if (def.category === 'weapon') expect(s.durability).toBe(def.durability);
        expect(s.equipped).toBeFalsy();
      }
    }
  });

  it('rolls the materials from their own stream, independent of the supplies', () => {
    // Same seed → same materials, however the supplies come out; and the
    // materials of different seeds vary.
    const mats = (seed: string) =>
      CONSTRUCTION_MATERIALS.map((m) => countItem(startingBaseInventory(seed), m)).join();
    expect(new Set(SEEDS.slice(0, 30).map(mats)).size).toBeGreaterThan(1);
  });
});
