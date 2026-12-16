// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SKILL_IDS, SKILLS } from '@/content';
import { newGame, skillValue, type Human } from '@/sim';
import { SkillList } from './SkillList';

const fresh = newGame('UI-SKILLS').humans[0] as Human;
/** Nothing trained except 12 points of Stealth. */
const human: Human = {
  ...fresh,
  trainedSkills: {
    ...fresh.trainedSkills,
    ...Object.fromEntries(SKILL_IDS.map((id) => [id, 0])),
    stealth: 12,
  },
};

const renderList = (h: Human = human) =>
  render(
    <Tooltip.Provider>
      <SkillList human={h} />
    </Tooltip.Provider>,
  );
const rowFor = (name: string) =>
  within(screen.getByRole('list', { name: 'Skills' }))
    .getAllByRole('listitem')
    .find((li) => li.firstElementChild?.firstChild?.textContent === name) as HTMLElement;

describe('SkillList', () => {
  it('lists every skill with its value (attribute + trained)', () => {
    renderList();
    expect(screen.getAllByRole('listitem')).toHaveLength(SKILL_IDS.length);
    for (const id of SKILL_IDS) {
      expect(rowFor(SKILLS[id].name)).toHaveTextContent(String(skillValue(human, id)));
    }
    expect(rowFor('Stealth').lastElementChild).toHaveTextContent(
      String(human.attributes.perception + 12),
    );
  });

  it('shows trained skills brighter than untrained ones', () => {
    renderList();
    expect(rowFor('Stealth').lastElementChild).toHaveClass('text-ink');
    expect(rowFor('Charm').lastElementChild).toHaveClass('text-faint');
  });

  it('groups skills by attribute order (Strength skills first, Mental skills last)', () => {
    renderList();
    const names = screen
      .getAllByRole('listitem')
      .map((li) => li.firstElementChild?.firstChild?.textContent);
    const strength = ['Unarmed', 'Melee Weapons', 'Endurance'];
    const mental = ['Charm', 'Barter', 'Intimidate'];
    expect(names.slice(0, 3).sort()).toEqual([...strength].sort());
    expect(names.slice(-3).sort()).toEqual([...mental].sort());
  });

  it('explains a skill’s value on hover', async () => {
    renderList();
    fireEvent.focus(screen.getByText('Stealth'));
    expect(
      (await screen.findAllByText(`Perception ${human.attributes.perception} + 12 trained`)).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(SKILLS.stealth.description).length).toBeGreaterThan(0);
  });
});
