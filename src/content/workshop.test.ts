import { ITEMS } from './items';
import { WEAPON_TIERS } from './items/weaponTiers';
import { WORKSHOP_RULES } from './workshop';

/** What a cost is worth at the materials' trade values. */
const worth = (cost: Partial<Record<keyof typeof ITEMS, number>>) =>
  Object.entries(cost).reduce((sum, [m, n]) => sum + ITEMS[m as keyof typeof ITEMS].value * n, 0);

describe('workshop content', () => {
  const tiers = WORKSHOP_RULES.weaponTiers;

  it('has a recipe for every weapon tier but the unique one', () => {
    expect(tiers).toHaveLength(WEAPON_TIERS.filter((t) => !('unique' in t)).length);
  });

  it('makes each weapon tier dearer and slower than the last', () => {
    for (let i = 1; i < tiers.length; i++) {
      const [lower, higher] = [tiers[i - 1], tiers[i]];
      if (!lower || !higher) throw new Error('missing tier');
      expect(higher.turns).toBeGreaterThan(lower.turns);
      expect(worth(higher.cost)).toBeGreaterThan(worth(lower.cost));
    }
  });

  it('prices supplies cheap (Whetstone), medium (Projectiles), expensive (Ammo)', () => {
    const { whetstone, projectiles, ammo } = WORKSHOP_RULES.supplies;
    expect(worth(whetstone.cost)).toBeLessThan(worth(projectiles.cost));
    expect(worth(projectiles.cost)).toBeLessThan(worth(ammo.cost));
    for (const s of [whetstone, projectiles, ammo]) {
      expect(s.makes).toBeGreaterThan(0);
      expect(s.turns).toBeGreaterThan(0);
    }
  });

  it('only ever takes Machine and Electronic Parts, so it never competes with building and repairs', () => {
    const recipes = [...tiers, ...Object.values(WORKSHOP_RULES.supplies)];
    for (const { cost } of recipes) {
      expect(Object.keys(cost).every((m) => m === 'machineParts' || m === 'electronicParts')).toBe(
        true,
      );
    }
  });
});
