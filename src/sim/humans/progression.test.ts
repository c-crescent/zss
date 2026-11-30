import { HUMAN_RULES, PROGRESSION_RULES, SKILL_IDS } from '@/content';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { experienceToNextLevel, MAX_TRAINED_RANKS, skillValue } from './formulas';
import type { Human } from './human';
import { canSpendSkillPoints, gainExperience, roomInSkill, spendSkillPoints } from './progression';

const fresh = (): Human => {
  const h = newGame('LEVELS').humans[0];
  if (!h) throw new Error('no survivor');
  return structuredClone(h);
};

/** A game where h1 has these stats. */
function withStats(stats: Partial<Human['stats']>): GameState {
  const game = newGame('LEVELS');
  return {
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, stats: { ...h.stats, ...stats } } : h)),
  };
}
const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
/** Sends h1 travelling to a location 5 turns away (busy for a while). */
function travelling(game: GameState): GameState {
  const g = {
    ...game,
    locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance: 5 } : l)),
  };
  return resolveTurn(g, [
    { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
  ]);
}

describe('experience', () => {
  it('needs 100 for every level', () => {
    expect(experienceToNextLevel(1)).toBe(100);
    expect(experienceToNextLevel(7)).toBe(100);
  });

  it('levels up at 100, keeping any extra, and gives 15 skill points', () => {
    const h = fresh();
    expect(gainExperience(h, 99)).toBe(0);
    expect(h.stats).toMatchObject({ level: 1, experience: 99, skillPoints: 0 });
    expect(gainExperience(h, 4)).toBe(1);
    expect(h.stats).toMatchObject({ level: 2, experience: 3, skillPoints: 15 });
  });

  it('can level up more than once from one big gain', () => {
    const h = fresh();
    expect(gainExperience(h, 250)).toBe(2);
    expect(h.stats).toMatchObject({ level: 3, experience: 50, skillPoints: 30 });
  });
});

describe('experience from effort', () => {
  it('turns every point of stamina spent into experience', () => {
    const game = travelling(newGame('LEVELS'));
    expect(h1(game).stats.experience).toBe(5); // −5 stamina travelling
  });

  it('only counts stamina actually spent', () => {
    const game = travelling(withStats({ stamina: 3 }));
    expect(h1(game).stats.stamina).toBe(0);
    expect(h1(game).stats.experience).toBe(3);
  });

  it('gives nothing for resting', () => {
    expect(h1(resolveTurn(newGame('LEVELS'))).stats.experience).toBe(0);
  });

  it('doubles both stamina cost and experience while fighting', () => {
    let game = newGame('LEVELS');
    game = {
      ...game,
      locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance: 1 } : l)),
    };
    game = resolveTurn(game, [
      { kind: 'visit', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    game = {
      ...game,
      missions: game.missions.map((m) => ({ ...m, encounter: { threat: 30 } })), // survivable
      humans: game.humans.map((h) => ({ ...h, stats: { ...h.stats, experience: 0 } })),
    };
    const before = h1(game).stats.stamina;
    const after = resolveTurn(game);
    expect(h1(after).stats.experience).toBe(10);
    expect(h1(after).stats.stamina).toBe(before - 10);
  });

  it('levels up from effort and logs it', () => {
    const game = travelling(withStats({ experience: 98 }));
    expect(h1(game).stats).toMatchObject({ level: 2, experience: 3, skillPoints: 15 });
    expect(game.log.some((e) => /reached level 2/.test(e.message))).toBe(true);
  });
});

describe('spending skill points', () => {
  const withPoints = (points: number) => withStats({ skillPoints: points });

  it('adds 1 trained rank per point, and uses the points up', () => {
    const game = withPoints(5);
    const before = skillValue(h1(game), 'stealth');
    const next = spendSkillPoints(game, 'h1', { stealth: 3, medicine: 2 });
    expect(skillValue(h1(next), 'stealth')).toBe(before + 3);
    expect(h1(next).stats.skillPoints).toBe(0);
  });

  it('can spend some now and keep the rest', () => {
    const next = spendSkillPoints(withPoints(5), 'h1', { athletics: 2 });
    expect(h1(next).stats.skillPoints).toBe(3);
  });

  it('refuses to spend more points than they have', () => {
    expect(canSpendSkillPoints(withPoints(2), 'h1', { athletics: 3 })).toMatch(/only has 2 points/);
    expect(spendSkillPoints(withPoints(2), 'h1', { athletics: 3 }).humans).toEqual(
      withPoints(2).humans,
    );
  });

  it(`stops at ${MAX_TRAINED_RANKS} trained ranks and a value of ${HUMAN_RULES.skills.max}`, () => {
    expect(MAX_TRAINED_RANKS).toBe(HUMAN_RULES.skills.max - HUMAN_RULES.attributes.max);
    const game = withPoints(99);
    const h = h1(game);
    const nearlyMaxed = {
      ...game,
      humans: game.humans.map((x) =>
        x.id === 'h1'
          ? { ...x, trainedSkills: { ...x.trainedSkills, athletics: MAX_TRAINED_RANKS - 1 } }
          : x,
      ),
    };
    expect(roomInSkill(h1(nearlyMaxed), 'athletics')).toBe(
      Math.min(1, HUMAN_RULES.skills.max - skillValue(h1(nearlyMaxed), 'athletics')),
    );
    expect(canSpendSkillPoints(nearlyMaxed, 'h1', { athletics: 2 })).toMatch(/can't go any higher/);
    expect(roomInSkill(h, 'athletics')).toBeGreaterThan(0);
  });

  it('needs at least one point and real skills', () => {
    expect(canSpendSkillPoints(withPoints(5), 'h1', {})).toMatch(/at least one/);
    expect(canSpendSkillPoints(withPoints(5), 'h1', { notASkill: 1 } as never)).toMatch(
      /Unknown skill/,
    );
    expect(SKILL_IDS.length).toBeGreaterThan(0);
    expect(PROGRESSION_RULES.skillPointsPerLevel).toBe(15);
  });
});
