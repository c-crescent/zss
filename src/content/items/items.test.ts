import { CONSTRUCTION_MATERIALS, FACILITY_EFFECTS } from '../base';
import { SKILL_IDS, SKILLS } from '../humans';
import { CACHES } from '../locations';
import type { ConsumableItemDef, ItemDef } from './itemTypes';
import { ITEM_CATEGORY_IDS } from './categories';
import { COOKING_RULES } from '../cooking';
import { CONSUMABLE_ITEMS } from './consumables';
import { FOOD_ITEMS } from './food';
import { MATERIAL_ITEMS } from './materials';
import { MEDICINE_ITEMS } from './medicine';
import { VEHICLE_ITEMS } from './vehicles';
import { WEAPON_ITEMS } from './weapons';
import { FINDABLE_ITEM_IDS, ITEM_IDS, ITEMS, itemDef, UNIQUE_ITEM_IDS } from './items';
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
      // No expiry means it never spoils (only water, for now).
      if (def.expiresInTurns !== undefined) {
        expect(Number.isInteger(def.expiresInTurns) && def.expiresInTurns > 0).toBe(true);
      }
    },
  );

  it('has Water Bottles that never spoil', () => {
    expect('expiresInTurns' in ITEMS.waterBottle).toBe(false);
  });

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

  it('has 6 / 4 / 3 / 2 weapons of each type in tiers 1–4, and 3 unique ones in Tier 5', () => {
    for (const type of WEAPON_TYPE_IDS) {
      const counts = [1, 2, 3, 4, 5].map(
        (tier) =>
          ITEM_IDS.filter((id) => {
            const d = ITEMS[id];
            return d.category === 'weapon' && d.weaponType === type && d.tier === tier;
          }).length,
      );
      expect(counts).toEqual([6, 4, 3, 2, 3]);
    }
  });

  it('makes every weapon hit harder and last longer than any of a lower tier of its type', () => {
    const weapons = ITEM_IDS.flatMap((id) => {
      const d: ItemDef = ITEMS[id];
      return d.category === 'weapon' ? [d] : [];
    });
    for (const a of weapons) {
      for (const b of weapons) {
        if (a.weaponType !== b.weaponType || a.tier <= b.tier) continue;
        // A weapon that grows with its wielder's age is judged at the average age
        // (halfway through 18–65), since its listed damage is only the start.
        const damage = a.damage + (a.ageDamageYears ? Math.floor(41 / a.ageDamageYears) : 0);
        expect(damage, `${a.name} vs ${b.name}`).toBeGreaterThan(b.damage);
        if (a.ageDamageYears) continue; // its lasting power is a matter of design, not a ladder
        expect(a.damage * a.durability, `${a.name} vs ${b.name}`).toBeGreaterThan(
          b.damage * b.durability,
        );
      }
    }
  });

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

  it('has one skill item for each skill, each worth $15; other consumables are fuel or repairs', () => {
    const consumables = ITEM_IDS.flatMap((id) => {
      const def = ITEMS[id];
      return def.category === 'consumable' ? [def as ConsumableItemDef] : [];
    });
    const teachers = consumables.filter((d) => d.teaches);
    expect(teachers.map((d) => d.teaches).sort()).toEqual([...SKILL_IDS].sort());
    for (const d of teachers) expect(d.value).toBe(15);
    for (const d of consumables.filter((c) => !c.teaches)) expect(d.repairs).toBeDefined();
  });

  it('makes the Tier 5 weapons the unique ones, never found at random', () => {
    const tier5 = ITEM_IDS.filter((id) => {
      const d = ITEMS[id];
      return d.category === 'weapon' && d.tier === 5;
    });
    expect([...UNIQUE_ITEM_IDS].sort()).toEqual([...tier5].sort());
    expect(UNIQUE_ITEM_IDS).toHaveLength(9);
    for (const id of UNIQUE_ITEM_IDS) expect(FINDABLE_ITEM_IDS).not.toContain(id);
  });

  it('finds materials Wood : Components : Machine Parts : Electronic Parts at 5:3:1:1', () => {
    expect(CONSTRUCTION_MATERIALS.map((m) => ITEMS[m].findWeight)).toEqual([5, 3, 1, 1]);
  });

  it('has a repair supply for every weapon type and for vehicles, each restoring some durability', () => {
    const repairs = ITEM_IDS.flatMap((id) => {
      const def = itemDef(id);
      return def.category === 'consumable' && def.repairs ? [def.repairs] : [];
    });
    expect(new Set(repairs.map((r) => r.target))).toEqual(new Set([...WEAPON_TYPE_IDS, 'vehicle']));
    for (const r of repairs) expect(r.amount).toBeGreaterThan(0);
  });

  it('lets two weapon repair supplies mend any non-unique weapon of up to 100 durability', () => {
    for (const type of WEAPON_TYPE_IDS) {
      const supply = ITEM_IDS.flatMap((id) => {
        const d = itemDef(id);
        return d.category === 'consumable' && d.repairs?.target === type ? [d.repairs.amount] : [];
      });
      expect(supply).toHaveLength(1);
      const mendable = ITEM_IDS.filter((id) => {
        const d = itemDef(id);
        return d.category === 'weapon' && d.weaponType === type && d.tier < 5;
      }).filter((id) => {
        const d = ITEMS[id];
        return d.category === 'weapon' && d.durability <= 2 * (supply[0] ?? 0);
      });
      expect(mendable.length).toBeGreaterThanOrEqual(14); // all but the odd tough one
    }
  });

  it('has 10 vehicles and 11 medicines', () => {
    expect(ITEM_IDS.filter((id) => ITEMS[id].category === 'vehicle')).toHaveLength(10);
    expect(ITEM_IDS.filter((id) => ITEMS[id].category === 'medicine')).toHaveLength(11);
  });

  it('has 40 foods to find (30 + 10 vegetables), with plenty for hunger, thirst and both', () => {
    const foods = ITEM_IDS.flatMap((id) => {
      const d = itemDef(id);
      return d.category === 'food' && !d.cookedOnly ? [d.restores] : [];
    });
    expect(foods).toHaveLength(40);
    const count = (kind: (r: (typeof foods)[number]) => boolean) => foods.filter(kind).length;
    expect(count((r) => !!r.hunger && !r.thirst)).toBeGreaterThanOrEqual(5);
    expect(count((r) => !r.hunger && !!r.thirst)).toBeGreaterThanOrEqual(5);
    expect(count((r) => !!r.hunger && !!r.thirst)).toBeGreaterThanOrEqual(5);
  });

  it('has three cooked-only meals, each better than the last, none of them findable', () => {
    const meals = Object.values(COOKING_RULES.meals).map((id) => itemDef(id));
    for (const m of meals) {
      expect(m.category === 'food' && m.cookedOnly).toBe(true);
      expect(m.startingItem).toBe(false);
    }
    expect(ITEM_IDS.filter((id) => 'cookedOnly' in ITEMS[id]).sort()).toEqual(
      Object.values(COOKING_RULES.meals).sort(),
    );
    const restores = meals.map((m) => (m.category === 'food' ? m.restores : {}));
    expect(restores).toEqual([
      { hunger: 30, thirst: 40 },
      { hunger: 60, thirst: 80 },
      { hunger: 100, thirst: 100 },
    ]);
    for (const id of Object.values(COOKING_RULES.meals)) {
      expect(FINDABLE_ITEM_IDS).not.toContain(id);
    }
  });

  it('has 10 garden vegetables, each restoring 10 hunger and 10 thirst', () => {
    const crops = FACILITY_EFFECTS.garden.crops;
    expect(crops).toHaveLength(10);
    expect(new Set(crops).size).toBe(10);
    for (const id of crops) {
      const d = itemDef(id);
      expect(d.category).toBe('food');
      if (d.category === 'food') expect(d.restores).toEqual({ hunger: 10, thirst: 10 });
      expect(FINDABLE_ITEM_IDS).toContain(id);
    }
  });

  it('gives every item a different name', () => {
    const names = ITEM_IDS.map((id) => ITEMS[id].name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(ITEM_IDS.filter((id) => ITEMS[id].category === 'weapon'))(
    '%s is priced by damage × durability (within 10% of its type’s rate)',
    (id) => {
      const def = itemDef(id);
      if (def.category !== 'weapon') throw new Error('not a weapon');
      const fair = def.damage * def.durability * WEAPON_TYPES[def.weaponType].valuePerPoint;
      expect(Math.abs(def.value - fair)).toBeLessThanOrEqual(Math.max(1, fair * 0.1));
    },
  );

  it('makes every vehicle a car, naming its body type in brackets', () => {
    for (const id of ITEM_IDS.filter((i) => ITEMS[i].category === 'vehicle')) {
      expect(ITEMS[id].name).toMatch(
        /^\S+ .+ \((hatchback|.*sedan|station wagon|minivan|muscle car|crossover|pickup truck|SUV|jeep)\)$/,
      );
    }
  });

  it('gives each weapon type a starting weapon and some medicine to start with', () => {
    for (const t of WEAPON_TYPE_IDS) {
      expect(
        ITEM_IDS.some((id) => {
          const d = itemDef(id);
          return d.category === 'weapon' && d.weaponType === t && d.startingItem;
        }),
      ).toBe(true);
    }
    expect(ITEM_IDS.some((id) => ITEMS[id].category === 'medicine' && ITEMS[id].startingItem)).toBe(
      true,
    );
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

describe('item files', () => {
  it('has unique ids across files, and every item sits in the file of its category', () => {
    const files = {
      consumable: CONSUMABLE_ITEMS,
      material: MATERIAL_ITEMS,
      weapon: WEAPON_ITEMS,
      food: FOOD_ITEMS,
      vehicle: VEHICLE_ITEMS,
      medicine: MEDICINE_ITEMS,
    };
    const ids = Object.values(files).flatMap((f) => Object.keys(f));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(ITEM_IDS.length);
    for (const [category, file] of Object.entries(files)) {
      for (const def of Object.values(file)) expect(def.category).toBe(category);
    }
  });
});

describe('infection medicine', () => {
  it('Antibiotics treat infection and the Serum cures it, and neither heals', () => {
    const { antibiotics, serum } = MEDICINE_ITEMS;
    expect(antibiotics).toMatchObject({ heals: 0, treatsInfection: true });
    expect(serum).toMatchObject({ heals: 0, curesInfection: true });
  });

  it('keeps the Serum out of every random source, and names a real cache', () => {
    expect(FINDABLE_ITEM_IDS).not.toContain('serum');
    expect(FINDABLE_ITEM_IDS).toContain('antibiotics');
    expect(Object.keys(CACHES)).toContain(MEDICINE_ITEMS.serum.cacheOnly);
    const cacheOnly = ITEM_IDS.filter((id) => 'cacheOnly' in ITEMS[id]);
    expect(cacheOnly).toEqual(['serum']);
  });
});

describe('weapon repair supplies', () => {
  it('are found 30% more often than the Gas Can', () => {
    for (const id of ['whetstone', 'projectiles', 'ammo'] as const) {
      expect(ITEMS[id].findWeight).toBeCloseTo(ITEMS.gasCan.findWeight * 1.3);
    }
  });
});
