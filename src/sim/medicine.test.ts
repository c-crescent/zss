import { addItem, skillValue, statMax, type Human } from './humans';
import { applyMedicine, canApplyMedicine } from './medicine';
import { newGame } from './newGame';
import { medicineHealth } from './needs';
import type { GameState } from './state';

/** h1 carrying 2 bandages and a water bottle, hurt as given. */
function hurt(stats: Partial<Human['stats']>): GameState {
  const game = newGame('MEDICINE');
  return {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1'
        ? {
            ...h,
            stats: { ...h.stats, ...stats },
            inventory: addItem(addItem([], 'bandages', 2), 'waterBottle'),
          }
        : h,
    ),
  };
}
const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1');
const bandages = (g: GameState) => h1(g)?.inventory.findIndex((s) => s.item === 'bandages') ?? -1;

describe('using medicine by hand', () => {
  it('heals trauma and health like using it on their own, and uses one item', () => {
    const game = hurt({ trauma: 3, health: 40 });
    const next = applyMedicine(game, 'h1', bandages(game));
    expect(h1(next)?.stats.trauma).toBe(2); // bandages heal 1 trauma…
    // …and 1 × 15 health, plus 1 per point of their Medicine skill.
    const medicine = skillValue(h1(next) as Human, 'medicine');
    expect(h1(next)?.stats.health).toBe(
      Math.min(statMax(h1(next) as Human, 'health'), 55 + medicine),
    );
    expect(h1(next)?.inventory.find((s) => s.item === 'bandages')?.quantity).toBe(1);
    expect(next.log.at(-1)?.message).toMatch(/used Bandages/);
  });

  it('heals 1 more health per point of the user’s Medicine skill', () => {
    const game = hurt({ trauma: 1, health: 1 });
    const withMedicine = (trained: number): GameState => ({
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, trainedSkills: { ...h.trainedSkills, medicine: trained } } : h,
      ),
    });
    const healed = (g: GameState) =>
      (h1(applyMedicine(g, 'h1', bandages(g)))?.stats.health ?? 0) - 1;
    const low = withMedicine(0);
    const high = withMedicine(20);
    const lowSkill = skillValue(h1(low) as Human, 'medicine');
    expect(healed(low)).toBe(15 + lowSkill);
    expect(healed(high)).toBe(15 + lowSkill + 20);
    expect(medicineHealth(1, h1(high) as Human)).toEqual({
      formula: '15 × trauma healed + Medicine',
      working: `15 × 1 + ${lowSkill + 20}`,
      result: 15 + lowSkill + 20,
    });
  });

  it('never heals past full health or below 0 trauma', () => {
    const game = newGame('MEDICINE');
    const max = statMax(game.humans[0] as Human, 'health');
    const g = hurt({ trauma: 0, health: max - 5 });
    const next = applyMedicine(g, 'h1', bandages(g));
    expect(h1(next)?.stats.health).toBe(max);
    expect(h1(next)?.stats.trauma).toBe(0);
  });

  it('refuses when there is nothing to heal, or the item isn’t medicine', () => {
    const game = newGame('MEDICINE');
    const max = statMax(game.humans[0] as Human, 'health');
    const fine = hurt({ trauma: 0, health: max });
    expect(canApplyMedicine(fine, 'h1', bandages(fine))).toMatch(/nothing to heal/);
    expect(applyMedicine(fine, 'h1', bandages(fine))).toBe(fine);

    const sore = hurt({ trauma: 1 });
    const water = h1(sore)?.inventory.findIndex((s) => s.item === 'waterBottle') ?? -1;
    expect(canApplyMedicine(sore, 'h1', water)).toMatch(/isn’t medicine/);
  });

  it('is refused once the run is over', () => {
    const game = hurt({ trauma: 2 });
    expect(canApplyMedicine({ ...game, humans: [] }, 'h1', 0)).toMatch(/run is over/);
  });
});
