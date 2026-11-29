// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ITEMS, OCCUPATIONS } from '@/content';
import {
  addItem,
  addStack,
  carriedWeight,
  encumbranceCapacity,
  explainMax,
  fullName,
  newGame,
  statMax,
  type Human,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SurvivorCard } from './SurvivorCard';
import { SurvivorPanel } from './SurvivorPanel';

const group = newGame('TEST-1').humans;
const human = group[0] as Human;

/** Puts `h` in the store (as the first survivor) and renders their card with the panel. */
const renderRow = (h: Human = human) => {
  const game = newGame('TEST-1');
  useGameStore.setState({
    game: { ...game, humans: [h, ...game.humans.slice(1)] },
    orders: [],
    tactics: {},
    survivorPanel: null,
  });
  return render(
    <Tooltip.Provider>
      <SurvivorCard human={h} />
      <SurvivorPanel />
    </Tooltip.Provider>,
  );
};

/** Renders a survivor's card and opens their panel (full details). */
const renderCard = (h: Human = human) => {
  const result = renderRow(h);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(fullName(h)) }));
  return result;
};

describe('SurvivorCard condensed view', () => {
  it('starts condensed: name, level and status, but no full details', () => {
    renderRow();
    const row = screen.getByRole('button', { name: new RegExp(fullName(human)) });
    expect(row).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getByTestId('survivor-status')).toHaveTextContent('At Base');
    expect(screen.queryByRole('list', { name: 'Skills' })).not.toBeInTheDocument();
    expect(screen.queryByRole('meter', { name: 'Health' })).not.toBeInTheDocument();
  });

  it('shows health, stamina, hunger and thirst as numbers', () => {
    const tired: Human = { ...human, stats: { ...human.stats, stamina: 10, hunger: 40 } };
    renderRow(tired);
    const stats = screen.getByRole('definition', { name: /^Health / });
    expect(stats).toHaveTextContent(String(human.stats.health));
    // Same colour rules as the full bars.
    expect(screen.getByRole('definition', { name: /^Health / })).toHaveClass('text-ink');
    expect(screen.getByRole('definition', { name: /^Stamina / })).toHaveTextContent('10');
    expect(screen.getByRole('definition', { name: /^Stamina / })).toHaveClass('text-danger');
    expect(screen.getByRole('definition', { name: /^Hunger / })).toHaveClass('text-warn');
    expect(screen.getByRole('definition', { name: /^Thirst / })).toHaveTextContent(
      String(human.stats.thirst),
    );
  });

  it('opens everything about the survivor in a pop-up panel', () => {
    renderCard();
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    expect(within(panel).getByRole('list', { name: 'Skills' })).toBeInTheDocument();
    expect(within(panel).getByRole('meter', { name: 'Health' })).toBeInTheDocument();
    expect(within(panel).getByRole('region', { name: 'Inventory' })).toBeInTheDocument();
    expect(within(panel).getByRole('region', { name: 'Relationships' })).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('puts inventory top right and relationships, scrolling after 5, pinned bottom right', () => {
    renderCard();
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    const inventory = within(panel).getByRole('region', { name: 'Inventory' });
    const relationships = within(panel).getByRole('region', { name: 'Relationships' });
    // Same column, inventory first, relationships pushed to the bottom.
    const column = inventory.parentElement;
    expect(column).toHaveClass('flex', 'flex-col');
    expect(column?.contains(relationships)).toBe(true);
    expect(relationships.parentElement).toHaveClass('mt-auto');
    // Both scroll; relationships has room for 5 rows.
    expect(inventory.querySelector('[data-scroll]')).toHaveClass('overflow-y-auto');
    expect(relationships.querySelector('[data-scroll]')).toHaveClass(
      'overflow-y-auto',
      'max-h-[6.75rem]',
    );
  });

  it('shows stress (amber) and trauma (red) as pips in the short list', () => {
    renderRow({ ...human, stats: { ...human.stats, stress: 2, trauma: 1 } });
    const pips = screen.getByTestId('threat-pips');
    const stress = within(pips).getByRole('meter', { name: 'Stress' });
    const trauma = within(pips).getByRole('meter', { name: 'Trauma' });
    expect(stress).toHaveAttribute('aria-valuenow', '2');
    expect(trauma).toHaveAttribute('aria-valuenow', '1');
    expect(stress.querySelectorAll('.bg-warn')).toHaveLength(2);
    expect(trauma.querySelectorAll('.bg-danger')).toHaveLength(1);
    // One pip per point up to the survivor's maximum.
    expect(stress.querySelectorAll('.rounded-full')).toHaveLength(statMax(human, 'stress'));
  });
});

describe('SurvivorCard', () => {
  it('lists each item stack with its count, category and total weight', () => {
    renderCard({
      ...human,
      inventory: [
        { item: 'crowbar', quantity: 1 },
        { item: 'bandages', quantity: 3 },
      ],
    });
    const list = screen.getByRole('list', { name: 'Inventory' });
    expect(list.children).toHaveLength(2);
    expect(list.children[0]).toHaveTextContent(`${ITEMS.crowbar.name}100/10015 dmgMelee2.5 kg`);
    expect(list.children[1]).toHaveTextContent(`${ITEMS.bandages.name}×3Medicine0.3 kg`);
    expect(screen.getByRole('region', { name: 'Inventory' })).toHaveTextContent('4 items');
  });

  it('shows carried weight against capacity on the encumbrance bar', () => {
    renderCard();
    const meter = screen.getByRole('meter', { name: 'Encumbrance' });
    expect(meter).toHaveAttribute('aria-valuenow', String(carriedWeight(human)));
    expect(meter).toHaveAttribute('aria-valuemax', String(encumbranceCapacity(human)));
  });

  it('turns the encumbrance bar red when nearly full', () => {
    const heavy: Human = { ...human, inventory: [{ item: 'crowbar', quantity: 40 }] };
    renderCard(heavy);
    expect(screen.getByRole('meter', { name: 'Encumbrance' })).toHaveAttribute(
      'data-tone',
      'danger',
    );
  });
});

describe('SurvivorCard occupation', () => {
  it('shows the occupation name, not its id', () => {
    renderCard({ ...human, info: { ...human.info, occupation: 'highSchoolTeacher' } });
    expect(screen.getByText(OCCUPATIONS.highSchoolTeacher.name)).toBeInTheDocument();
    expect(screen.queryByText(/highSchoolTeacher/)).not.toBeInTheDocument();
  });
});

describe('SurvivorCard formula tooltips', () => {
  it.each([
    ['Health', 'health'],
    ['Stamina', 'stamina'],
    ['Hunger', 'hunger'],
    ['Thirst', 'thirst'],
    ['Stress', 'stress'],
    ['Trauma', 'trauma'],
    ['Encumbrance', 'encumbrance'],
  ] as const)('shows the %s formula with real numbers', async (label, stat) => {
    renderCard();
    const worked = explainMax(human, stat);
    fireEvent.focus(screen.getByRole('group', { name: label }));
    const tips = await screen.findAllByText(worked.formula, { exact: false });
    expect(tips.length).toBeGreaterThan(0);
    expect(screen.getAllByText(worked.working, { exact: false }).length).toBeGreaterThan(0);
  });
});

describe('SurvivorCard stat hover area', () => {
  it.each(['Health', 'Stamina', 'Hunger', 'Thirst', 'Encumbrance', 'Stress', 'Trauma'])(
    '%s: the bar or pips are inside the hoverable area, not just the name',
    (label) => {
      renderCard();
      const group = screen.getByRole('group', { name: label });
      expect(group).toContainElement(screen.getByRole('meter', { name: label }));
      expect(group).toHaveTextContent(label);
    },
  );
});

describe('SurvivorCard relationships', () => {
  it('shows each relationship with its description in brackets and its points', () => {
    const [a, b, c] = group;
    if (!a || !b || !c) throw new Error('need 3 survivors');
    renderCard({ ...a, info: { ...a.info, relationships: { [b.id]: 45, [c.id]: 90 } } });
    const list = screen.getByRole('list', { name: 'Relationships' });
    expect(list.children[0]).toHaveTextContent(`${fullName(b)} (Friend)45`);
    expect(list.children[1]).toHaveTextContent(`${fullName(c)} (Partners)90`);
  });
});

describe('SurvivorCard item details', () => {
  it('shows how long food has left, and full details on hover', async () => {
    // newGame starts the store at turn 0, so bread found at turn 0 has its full shelf life.
    renderCard({ ...human, inventory: addItem(addItem([], 'bread', 2, 0), 'pistol') });
    const list = screen.getByRole('list', { name: 'Inventory' });
    // Weapons are listed before food.
    expect(list.children[0]).toHaveTextContent('Pistol80/8030 dmgFirearm');
    expect(list.children[1]).toHaveTextContent('Loaf of Bread×2Food');
    expect(within(list.children[1] as HTMLElement).getByTestId('spoils-in')).toHaveTextContent(
      'spoils in 4 days', // 16 turns × 6 hours
    );

    fireEvent.focus(within(list).getByText(ITEMS.bread.name));
    const tip = await screen.findAllByText(/\+15 hunger/);
    expect(tip.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\$3 each \(\$6\)/).length).toBeGreaterThan(0);
  });
});

describe('SurvivorCard vehicles', () => {
  it('does not show a weight for vehicles', () => {
    renderCard({ ...human, inventory: addItem(addItem([], 'car'), 'rope') });
    const list = screen.getByRole('list', { name: 'Inventory' });
    expect(within(list.children[0] as HTMLElement).queryByTestId('item-weight')).toBeNull();
    expect(within(list.children[1] as HTMLElement).getByTestId('item-weight')).toHaveTextContent(
      '1.5 kg',
    );
  });
});

describe('SurvivorCard weapons', () => {
  it('lists each weapon separately with durability and damage instead of a count', () => {
    const worn = { item: 'crowbar' as const, quantity: 1, durability: 30 };
    renderCard({ ...human, inventory: addStack(addItem([], 'crowbar'), worn) });
    const rows = screen.getByRole('list', { name: 'Inventory' }).children;
    expect(rows).toHaveLength(2);
    const [fresh, used] = [rows[0] as HTMLElement, rows[1] as HTMLElement];
    expect(within(fresh).getByTestId('durability')).toHaveTextContent('100/100');
    expect(within(used).getByTestId('durability')).toHaveTextContent('30/100');
    expect(within(used).getByTestId('durability')).toHaveClass('text-warn');
    expect(within(fresh).getByTestId('damage')).toHaveTextContent(`${ITEMS.crowbar.damage} dmg`);
    expect(fresh.textContent).not.toMatch(/×/);
  });
});

describe('SurvivorCard food that restores both', () => {
  it('shows both amounts in the tooltip', async () => {
    renderCard({ ...human, inventory: addItem([], 'cannedSoup', 1, 0) });
    fireEvent.focus(
      within(screen.getByRole('list', { name: 'Inventory' })).getByText('Canned Soup'),
    );
    expect((await screen.findAllByText('+15 hunger, +10 thirst')).length).toBeGreaterThan(0);
  });
});
