import { SURVIVAL_RULES } from '@/content';
import { newGame } from './newGame';
import { stressFromLowNeeds } from './needs';
import type { GameState } from './state';
import { withoutTraits } from './testing';

/** Everyone at the base is starving; h1 has `intimidate` trained, everyone else none. */
function hungry(intimidate: number, turn: number): GameState {
  const game = withoutTraits(newGame('DISCIPLINE'));
  return {
    ...game,
    turnsElapsed: turn,
    humans: game.humans.map((h) => ({
      ...h,
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: { ...h.trainedSkills, intimidate: h.id === 'h1' ? intimidate : 0 },
      stats: { ...h.stats, thirst: 0, stress: 0 },
    })),
  };
}

const stressed = (game: GameState, id: string): boolean => {
  const copy = structuredClone(game);
  stressFromLowNeeds(copy);
  return (copy.humans.find((h) => h.id === id)?.stats.stress ?? 0) > 0;
};

describe('Discipline', () => {
  it('never spares anyone when nobody else has Intimidate', () => {
    for (let t = 0; t < 40; t++) expect(stressed(hungry(0, t), 'h2')).toBe(true);
  });

  it('spares others at about the capped chance, but not the intimidator themself', () => {
    let spared = 0;
    for (let t = 0; t < 400; t++) {
      if (!stressed(hungry(100, t), 'h2')) spared++;
      expect(stressed(hungry(100, t), 'h1')).toBe(true);
    }
    const share = spared / 400;
    const max = SURVIVAL_RULES.discipline.max;
    expect(share).toBeGreaterThan(max - 0.1);
    expect(share).toBeLessThan(max + 0.1);
  });

  it('is repeatable for the same turn', () => {
    expect(stressed(hungry(30, 7), 'h2')).toBe(stressed(hungry(30, 7), 'h2'));
  });
});
