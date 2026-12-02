import { ITEMS, SKILLS, SKILL_IDS, type ItemId } from '@/content';
import { GAME_OVER_REASON } from './gameOver';
import { addItem, countItem, MAX_TRAINED_RANKS, skillValue, type Human } from './humans';
import { applySkillItem, canApplySkillItem, skillTaught } from './consumables';
import { newGame } from './newGame';
import type { GameState } from './state';

const base = newGame('SKILL-ITEMS');

/** h1 carrying `n` of `item` (at index 0). */
function carrying(item: ItemId, n = 1, h1Changes: Partial<Human> = {}): GameState {
  return {
    ...base,
    humans: base.humans.map((h) =>
      h.id === 'h1' ? { ...h, ...h1Changes, inventory: addItem([], item, n) } : h,
    ),
  };
}
const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;

describe('skill items', () => {
  it('has exactly one for each skill', () => {
    const taught = (Object.keys(ITEMS) as ItemId[]).flatMap((i) => skillTaught(i) ?? []);
    expect([...taught].sort()).toEqual([...SKILL_IDS].sort());
  });

  it('adds 1 to the skill, uses one up and logs it', () => {
    const g = carrying('cookbook', 2);
    const before = skillValue(h1(g), 'cooking');
    const after = applySkillItem(g, 'h1', 0);
    expect(skillValue(h1(after), 'cooking')).toBe(before + 1);
    expect(h1(after).trainedSkills.cooking).toBe(h1(g).trainedSkills.cooking + 1);
    expect(countItem(h1(after).inventory, 'cookbook')).toBe(1);
    expect(after.log.at(-1)?.message).toMatch(
      new RegExp(`studied the Cookbook: \\+1 ${SKILLS.cooking.name} \\(now ${before + 1}\\)`),
    );
  });

  it('is refused once the skill can’t go higher, using nothing', () => {
    const trained = { ...h1(base).trainedSkills, cooking: MAX_TRAINED_RANKS };
    const g = carrying('cookbook', 1, { trainedSkills: trained } as Partial<Human>);
    expect(canApplySkillItem(g, 'h1', 0)).toMatch(/Cooking can’t go any higher/);
    expect(applySkillItem(g, 'h1', 0)).toBe(g);
  });

  it('refuses things that teach nothing, and once the game is over', () => {
    expect(canApplySkillItem(carrying('ammo'), 'h1', 0)).toBe('That doesn’t teach anything.');
    expect(canApplySkillItem({ ...carrying('cookbook'), humans: [] }, 'h1', 0)).toBe(
      GAME_OVER_REASON,
    );
  });
});
