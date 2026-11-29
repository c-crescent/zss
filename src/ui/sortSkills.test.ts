import { ATTRIBUTE_IDS, SKILL_IDS, SKILLS } from '@/content';
import { newGame, skillValue, type Human } from '@/sim';
import { sortSkills } from './sortSkills';

const base = newGame('TEST-1').humans[0] as Human;

describe('sortSkills', () => {
  it('groups skills by attribute, in attribute order', () => {
    const order = sortSkills(base).map((s) => ATTRIBUTE_IDS.indexOf(SKILLS[s].attribute));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('puts higher values first within an attribute group', () => {
    const untrained = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
    const human = { ...base, trainedSkills: { ...untrained, stealth: 3, firearms: 1 } };
    const group = sortSkills(human).filter((s) => SKILLS[s].attribute === 'perception');
    expect(group.slice(0, 2)).toEqual(['stealth', 'firearms']);
    const values = group.map((s) => skillValue(human, s));
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it('sorts ties alphabetically', () => {
    const untrained = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
    const names = sortSkills({ ...base, trainedSkills: untrained })
      .filter((s) => SKILLS[s].attribute === 'perception')
      .map((s) => SKILLS[s].name);
    expect(names).toEqual(['Driving', 'Firearms', 'Lockpicking', 'Ranged Weapons', 'Stealth']);
  });
});
