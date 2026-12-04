import { RAIDER_TYPES, RAIDER_TYPE_IDS } from './raiders';

describe('raider types', () => {
  it('are ten, each with a positive weight and strength', () => {
    expect(RAIDER_TYPE_IDS).toHaveLength(10);
    for (const id of RAIDER_TYPE_IDS) {
      expect(RAIDER_TYPES[id].weight).toBeGreaterThan(0);
      expect(RAIDER_TYPES[id].strength).toBeGreaterThan(0);
    }
  });

  it('average out near the baseline strength, so the 125% baseline still means what it says', () => {
    const total = RAIDER_TYPE_IDS.reduce((n, id) => n + RAIDER_TYPES[id].weight, 0);
    const mean =
      RAIDER_TYPE_IDS.reduce(
        (n, id) => n + RAIDER_TYPES[id].weight * RAIDER_TYPES[id].strength,
        0,
      ) / total;
    expect(mean).toBeGreaterThan(0.9);
    expect(mean).toBeLessThan(1.1);
  });
});
