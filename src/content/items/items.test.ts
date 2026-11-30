import { CONSTRUCTION_MATERIALS } from '../base';
import { SKILLS } from '../humans';
import { ITEM_CATEGORY_IDS } from './categories';
import { ITEM_IDS, ITEMS, itemDef } from './items';
import { WEAPON_TYPE_IDS, WEAPON_TYPES } from './weaponTypes';

// TypeScript already checks each item has the fields its category needs
// (e.g. a weapon type for weapons). These tests catch impossible numbers.

describe('items', () => {
  it.each(ITEM_IDS)('%s has a whole-dollar trade value above 0', (id) => {
    expect(Number.isInteger(ITEMS[id].value)).toBe(true);
    expect(ITEMS[id].value).toBeGreaterThan(0);
  });

  it.each(ITEM_IDS)('%s weighs something, unless it is a vehicle', (id) => {
    const def = itemDef(id);
    if (def.category === 'vehicle') expect(def.weight).toBe(0);
    else expect(def.weight).toBeGreaterThan(0);
  });

  it.each(ITEM_IDS.filter((id) => itemDef(id).category === 'food'))(
    'food %s restores something and keeps for a while',
    (id) => {
      const def = itemDef(id);
      if (def.category !== 'food') throw new Error('not food');
      const amounts = [def.restores.hunger, def.restores.thirst].filter((n) => n !== undefined);
      expect(amounts.length).toBeGreaterThan(0);
      for (const n of amounts) expect(Number.isInteger(n) && n > 0).toBe(true);
      expect(Number.isInteger(def.expiresInTurns) && def.expiresInTurns > 0).toBe(true);
    },
  );

  it.each(ITEM_IDS.filter((id) => ['weapon', 'vehicle'].includes(ITEMS[id].category)))(
    '%s has a whole-number durability above 0 (and damage, for weapons)',
    (id) => {
      const def = itemDef(id);
      if (def.category !== 'weapon' && def.category !== 'vehicle') throw new Error('no durability');
      expect(Number.isInteger(def.durability) && def.durability > 0).toBe(true);
      if (def.category === 'weapon') {
        expect(Number.isInteger(def.damage) && def.damage > 0).toBe(true);
      }
    },
  );

  it('has at least one item in every category and weapon type', () => {
    for (const c of ITEM_CATEGORY_IDS) {
      expect(ITEM_IDS.some((id) => ITEMS[id].category === c)).toBe(true);
    }
    for (const t of WEAPON_TYPE_IDS) {
      expect(
        ITEM_IDS.some((id) => {
          const d = itemDef(id);
          return d.category === 'weapon' && d.weaponType === t;
        }),
      ).toBe(true);
    }
  });

  it('has food for hunger, for thirst, and for both', () => {
    const kinds = new Set(
      ITEM_IDS.flatMap((id) => {
        const d = itemDef(id);
        if (d.category !== 'food') return [];
        const { hunger, thirst } = d.restores;
        return [hunger && thirst ? 'both' : hunger ? 'hunger' : 'thirst'];
      }),
    );
    expect(kinds).toEqual(new Set(['both', 'hunger', 'thirst']));
  });

  it('makes materials exactly what facilities are built from', () => {
    const materials = ITEM_IDS.filter((id) => ITEMS[id].category === 'material');
    expect([...materials].sort()).toEqual([...CONSTRUCTION_MATERIALS].sort());
  });

  it('has a repair supply for every weapon type, each restoring some durability', () => {
    const repairs = ITEM_IDS.flatMap((id) => {
      const def = itemDef(id);
      return def.category === 'consumable' && def.repairs ? [def.repairs] : [];
    });
    expect(new Set(repairs.map((r) => r.weaponType))).toEqual(new Set(WEAPON_TYPE_IDS));
    for (const r of repairs) expect(r.amount).toBeGreaterThan(0);
  });

  it('links every weapon type to a real skill', () => {
    for (const t of Object.values(WEAPON_TYPES)) expect(SKILLS[t.skill]).toBeDefined();
  });

  it('has starting items, and never starts survivors with a vehicle', () => {
    expect(ITEM_IDS.some((id) => ITEMS[id].startingItem)).toBe(true);
    for (const id of ITEM_IDS) {
      if (ITEMS[id].category === 'vehicle') expect(ITEMS[id].startingItem).toBe(false);
    }
  });
});
