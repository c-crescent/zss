import { addItem } from './inventory';
import { skillValue, statMax } from './formulas';
import { FINDABLE_ITEM_IDS, ITEM_IDS, ITEMS, TRAIT_IDS, traitDef } from '@/content';
import {
  compareWeapons,
  ensureEquipped,
  equippedWeapon,
  weaponDamage,
  weaponFindWeight,
  damageAt,
  damageFactors,
  effectiveLuck,
  healFromFighting,
  needsDrain,
  effectiveSkill,
} from './weapons';
import type { Human, InventoryStack } from './human';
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
    expect(dmg?.base).toBe(ITEMS.crowbar.damage);
    expect(dmg?.total).toBe(ITEMS.crowbar.damage + (dmg?.skill ?? 0));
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
  const weapons = FINDABLE_ITEM_IDS.filter((id) => ITEMS[id].category === 'weapon');

  it('averages 1 over the weapons that can be found, and is 1 for anything else', () => {
    const sum = weapons.reduce((s, id) => s + weaponFindWeight(id), 0);
    expect(sum / weapons.length).toBeCloseTo(1);
    expect(weaponFindWeight('cannedBeans')).toBe(1);
  });

  it('shares 4 : 3 : 2 : 1 between Tiers 1–4 within each weapon type, and never rolls a unique', () => {
    const share = (type: string, tier: number) =>
      ITEM_IDS.filter((id) => {
        const d = ITEMS[id];
        return d.category === 'weapon' && d.weaponType === type && d.tier === tier;
      }).reduce((s, id) => s + weaponFindWeight(id), 0);
    for (const type of ['melee', 'ranged', 'firearm']) {
      const tiers = [1, 2, 3, 4, 5].map((t) => share(type, t));
      const total = tiers.reduce((a, b) => a + b, 0);
      expect(tiers.map((t) => t / total)).toEqual(
        [4, 3, 2, 1, 0].map((w) => expect.closeTo(w / 10)),
      );
    }
  });
});

describe('effectiveLuck', () => {
  const [h] = newGame('LUCK').humans;
  if (!h) throw new Error('no survivor');
  const will = { item: 'heavensWill' as const, quantity: 1, durability: 140 };

  it('adds Heaven’s Will’s +20 Luck while it’s equipped, past the maximum', () => {
    const maxed = { ...h, attributes: { ...h.attributes, luck: 20 } };
    expect(effectiveLuck({ ...maxed, inventory: [{ ...will, equipped: true }] })).toBe(40);
  });

  it('adds nothing while it’s only carried, or for other weapons', () => {
    expect(effectiveLuck({ ...h, inventory: [will] })).toBe(h.attributes.luck);
    expect(
      effectiveLuck({
        ...h,
        inventory: [{ item: 'crowbar', quantity: 1, durability: 100, equipped: true }],
      }),
    ).toBe(h.attributes.luck);
  });
});

describe('effectiveSkill', () => {
  const [h] = newGame('SKILLBONUS').humans;
  if (!h) throw new Error('no survivor');
  const bow = { item: 'sharkha' as const, quantity: 1, durability: 90 };
  const gun = { item: 'firstAmendment' as const, quantity: 1, durability: 90 };
  const equipped = <T extends { quantity: number }>(s: T) => ({ ...s, equipped: true as const });

  it('adds Sharkha’s Stealth bonus while it’s equipped, never past 100', () => {
    const bonus = ITEMS.sharkha.skillBonus.stealth;
    expect(effectiveSkill({ ...h, inventory: [equipped(bow)] }, 'stealth')).toBe(
      Math.min(100, skillValue(h, 'stealth') + bonus),
    );
    const master = { ...h, trainedSkills: { ...h.trainedSkills, stealth: 80 } };
    expect(effectiveSkill({ ...master, inventory: [equipped(bow)] }, 'stealth')).toBe(100);
  });

  it('leaves a trait’s bonus out of the maximum, but not its penalty', () => {
    const at = (traits: Human['traits']) =>
      effectiveSkill(
        {
          ...h,
          traits,
          attributes: { ...h.attributes, perception: 20 },
          trainedSkills: { ...h.trainedSkills, stealth: 80 },
          inventory: [equipped(bow)],
        },
        'stealth',
      );
    const [gift, flaw] = [10, -10].map((n) =>
      TRAIT_IDS.find((id) => (traitDef(id).skills?.stealth ?? 0) === n),
    );
    if (!gift || !flaw) throw new Error('no Stealth traits');
    expect(at([])).toBe(100);
    expect(at([gift])).toBe(110);
    expect(at([flaw])).toBe(100);
  });

  it('adds the 1st Amendment’s +40 Intimidate, and only Intimidate', () => {
    const inventory = [equipped(gun)];
    expect(effectiveSkill({ ...h, inventory }, 'intimidate')).toBe(
      Math.min(100, skillValue(h, 'intimidate') + 40),
    );
    expect(effectiveSkill({ ...h, inventory }, 'stealth')).toBe(skillValue(h, 'stealth'));
  });

  it('adds nothing while the weapon is only carried', () => {
    expect(effectiveSkill({ ...h, inventory: [bow] }, 'stealth')).toBe(skillValue(h, 'stealth'));
    expect(effectiveSkill({ ...h, inventory: [gun] }, 'intimidate')).toBe(
      skillValue(h, 'intimidate'),
    );
  });
});

describe('damageAt', () => {
  const rifle = ITEMS.lyudmila;
  const crowbar = ITEMS.crowbar;

  it('adds +1 for every 3 years of age to Lyudmila, rounded down, only when an age is given', () => {
    const base = rifle.damage;
    expect(damageAt(rifle)).toBe(base);
    expect(damageAt(rifle, { turn: 0, age: 18 })).toBe(base + 6);
    expect(damageAt(rifle, { turn: 0, age: 20 })).toBe(base + 6);
    expect(damageAt(rifle, { turn: 0, age: 21 })).toBe(base + 7);
    expect(damageAt(rifle, { turn: 0, age: 65 })).toBe(base + 21);
  });

  it('ignores age for weapons without it, and combines with the daytime multiplier', () => {
    expect(damageAt(crowbar, { turn: 0, age: 60 })).toBe(crowbar.damage);
    expect(damageAt(ITEMS.galatine, { turn: 0, age: 60 })).toBe(ITEMS.galatine.damage * 2);
  });
});

describe('trauma damage', () => {
  const gun = ITEMS.postTrauma;

  it('adds 10 damage per trauma point to Post-Trauma', () => {
    expect(damageAt(gun)).toBe(gun.damage);
    for (const trauma of [0, 1, 2, 5]) {
      expect(damageAt(gun, { trauma })).toBe(gun.damage + 10 * trauma);
    }
  });

  it('leaves other weapons alone, and adds to the daytime boost rather than doubling with it', () => {
    expect(damageAt(ITEMS.crowbar, { trauma: 5 })).toBe(ITEMS.crowbar.damage);
    expect(damageFactors(gun, { turn: 0, trauma: 2 })).toEqual({
      day: 1,
      trauma: 20,
      age: 0,
      percent: 0,
    });
    expect(damageFactors(ITEMS.galatine, { turn: 0, trauma: 9 })).toEqual({
      day: 2,
      trauma: 0,
      age: 0,
      percent: 0,
    });
  });
});

describe('healFromFighting', () => {
  const [h] = newGame('REDRAIN').humans;
  if (!h) throw new Error('no survivor');
  const rain = { item: 'redRain' as const, quantity: 1, durability: 85, equipped: true as const };
  const hurt = (health: number, inventory: typeof h.inventory) => ({
    ...structuredClone(h),
    inventory,
    stats: { ...h.stats, health },
  });

  it('restores 10 health to the wielder, never past their maximum', () => {
    const a = hurt(20, [rain]);
    expect(healFromFighting(a)).toBe(10);
    expect(a.stats.health).toBe(30);
    const max = statMax(h, 'health');
    const b = hurt(max - 4, [rain]);
    expect(healFromFighting(b)).toBe(4);
    expect(b.stats.health).toBe(max);
    expect(healFromFighting(b)).toBe(0); // already full
  });

  it('heals nothing without it equipped, or with another weapon', () => {
    const carried = hurt(20, [{ item: 'redRain', quantity: 1, durability: 85 }]); // not equipped
    expect(healFromFighting(carried)).toBe(0);
    const crowbar = hurt(20, [{ item: 'crowbar', quantity: 1, durability: 100, equipped: true }]);
    expect(healFromFighting(crowbar)).toBe(0);
    expect(crowbar.stats.health).toBe(20);
  });
});

describe('needsDrain', () => {
  const tomahawk = [
    { item: 'birdOfPrey' as const, quantity: 1, durability: 70, equipped: true as const },
  ];

  it('halves a drain over time with the weapon equipped, whole points each turn', () => {
    const over = (drain: number, turns: number) =>
      Array.from({ length: turns }, (_, t) =>
        needsDrain({ inventory: tomahawk, traits: [] }, drain, t),
      );
    expect(over(7, 4)).toEqual([3, 4, 3, 4]);
    expect(over(1, 4)).toEqual([0, 1, 0, 1]);
    expect(over(10, 3)).toEqual([5, 5, 5]);
    // Exactly half in the long run, whatever the drain.
    for (const drain of [1, 3, 7, 14]) {
      expect(over(drain, 100).reduce((a, b) => a + b, 0)).toBe(drain * 50);
    }
  });

  it('is the full drain without it, or when it is only carried', () => {
    expect(needsDrain({ inventory: [], traits: [] }, 7, 3)).toBe(7);
    expect(
      needsDrain(
        { inventory: [{ ...tomahawk[0], equipped: undefined } as never], traits: [] },
        7,
        3,
      ),
    ).toBe(7);
  });
});
