import { ITEMS, ITEM_IDS } from './items';
import { WORKSHOP_RULES } from './workshop';

/** What a cost is worth at the materials' trade values. */
const worth = (cost: Partial<Record<keyof typeof ITEMS, number>>) =>
  Object.entries(cost).reduce((sum, [m, n]) => sum + ITEMS[m as keyof typeof ITEMS].value * n, 0);

describe('workshop content', () => {
  const tiers = WORKSHOP_RULES.weaponTiers;

  it('starts the first tier at 0, so every weapon has a tier', () => {
    expect(tiers[0]?.minValue).toBe(0);
  });

  it('makes each weapon tier dearer, slower and for dearer weapons than the last', () => {
    for (let i = 1; i < tiers.length; i++) {
      const [lower, higher] = [tiers[i - 1], tiers[i]];
      if (!lower || !higher) throw new Error('missing tier');
      expect(higher.minValue).toBeGreaterThan(lower.minValue);
      expect(higher.turns).toBeGreaterThan(lower.turns);
      expect(worth(higher.cost)).toBeGreaterThan(worth(lower.cost));
    }
  });

  it('puts at least one weapon in every tier', () => {
    const weapons = ITEM_IDS.filter((id) => ITEMS[id].category === 'weapon');
    tiers.forEach((tier, i) => {
      const next = tiers[i + 1]?.minValue ?? Infinity;
      expect(weapons.some((w) => ITEMS[w].value >= tier.minValue && ITEMS[w].value < next)).toBe(
        true,
      );
    });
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
});
