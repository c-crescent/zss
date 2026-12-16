// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ITEMS, OCCUPATIONS } from '@/content';
import {
  addItem,
  addStack,
  carriedWeight,
  ensureEquipped,
  encumbranceCapacity,
  explainMax,
  fullName,
  newGame,
  skillValue,
  statMax,
  type Human,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { tipOf } from '../../testing';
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
    rests: [],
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
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${fullName(h)}`) }));
  return result;
};

describe('SurvivorCard condensed view', () => {
  it('starts condensed: name, level and status, but no full details', () => {
    renderRow();
    const row = screen.getByRole('button', { name: new RegExp(`^${fullName(human)}`) });
    expect(row).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getByTestId('survivor-status')).toHaveTextContent('At Base');
    expect(screen.queryByRole('list', { name: 'Skills' })).not.toBeInTheDocument();
    expect(screen.queryByRole('meter', { name: 'Health' })).not.toBeInTheDocument();
  });

  it('shows health, stamina, hunger and thirst as numbers', () => {
    // Hunger at 40% of their max: yellow (50% or less), not yet red.
    const hunger = Math.floor(statMax(human, 'hunger') * 0.4);
    const tired: Human = { ...human, stats: { ...human.stats, stamina: 10, hunger } };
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
    expect(within(panel).getByRole('region', { name: 'Carrying' })).toBeInTheDocument();
    expect(within(panel).getByRole('region', { name: 'People' })).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('scrolls each of its three columns by itself, none inside another', () => {
    renderCard();
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    const scroller = (el: Element) => el.closest('[data-scroll]');
    const carrying = within(panel).getByRole('region', { name: 'Carrying' });
    const people = within(panel).getByRole('region', { name: 'People' });
    const condition = within(panel).getByRole('region', { name: 'Condition' });
    const skills = within(panel).getByRole('region', { name: 'Skills' });
    expect(scroller(carrying)).toHaveClass('scroll-view');
    expect(scroller(people)).toBe(scroller(carrying));
    expect(new Set([skills, condition, carrying].map(scroller)).size).toBe(3);
    expect(panel.querySelectorAll('[data-scroll]')).toHaveLength(3);
    expect(panel.querySelector('[data-scroll] [data-scroll]')).toBeNull();
  });

  it('shows stress (amber) and trauma (red) as pips, one per point up to the maximum', () => {
    renderCard({ ...human, stats: { ...human.stats, stress: 2, trauma: 1 } });
    const stress = screen.getByRole('meter', { name: 'Stress' });
    const trauma = screen.getByRole('meter', { name: 'Trauma' });
    expect(stress).toHaveAttribute('aria-valuenow', '2');
    expect(trauma).toHaveAttribute('aria-valuenow', '1');
    expect(stress.querySelectorAll('.bg-warn')).toHaveLength(2);
    expect(trauma.querySelectorAll('.bg-danger')).toHaveLength(1);
    expect(stress.children).toHaveLength(statMax(human, 'stress'));
  });

  it('is only a name and the stat in the worst shape on a phone', () => {
    useGameStore.setState({ game: newGame('TEST-1'), orders: [], rests: [], survivorPanel: null });
    render(
      <Tooltip.Provider>
        <SurvivorCard human={human} compact />
      </Tooltip.Provider>,
    );
    const card = screen.getByRole('article', { name: fullName(human) });
    expect(within(card).getAllByRole('definition')).toHaveLength(1);
    expect(within(card).getByTestId('survivor-status')).toHaveTextContent('At Base');
    expect(within(card).getAllByRole('button')).toHaveLength(1); // only itself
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
    // Damage shows as base + their skill with it.
    const melee = skillValue(human, 'meleeWeapons');
    expect(list.children[0]).toHaveTextContent(
      `${ITEMS.crowbar.name}Melee${ITEMS.crowbar.damage} + ${melee} dmg100/1001.5 kg`,
    );
    expect(list.children[1]).toHaveTextContent(`${ITEMS.bandages.name}×3Medicine0.3 kg`);
    expect(screen.getByRole('region', { name: 'Carrying' })).toHaveTextContent('4 items');
  });

  it('shows carried weight against capacity on the encumbrance bar', () => {
    renderCard();
    const meter = screen.getByRole('meter', { name: 'Encumbrance' });
    expect(meter).toHaveAttribute('aria-valuenow', String(carriedWeight(human)));
    expect(meter).toHaveAttribute('aria-valuemax', String(encumbranceCapacity(human)));
  });

  it('turns the encumbrance bar red when over the capacity', () => {
    renderCard({ ...human, inventory: addItem([], 'gasCan', 40) });
    const meter = screen.getByRole('meter', { name: 'Encumbrance' });
    expect(Number(meter.getAttribute('aria-valuenow'))).toBeGreaterThan(encumbranceCapacity(human));
    expect(meter).toHaveAttribute('data-tone', 'danger');
  });

  it('turns the encumbrance bar yellow from 80% full, but not red until over', () => {
    // Engineering Textbooks are 1.2 kg: fill to just over 80% of capacity, without going over.
    const books = Math.ceil((encumbranceCapacity(human) * 0.8) / 1.2);
    renderCard({ ...human, inventory: [{ item: 'engineeringTextbook', quantity: books }] });
    expect(screen.getByRole('meter', { name: 'Encumbrance' })).toHaveAttribute('data-tone', 'warn');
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
  it('shows each relationship closest first, with its description and points', () => {
    const [a, b, c] = group;
    if (!a || !b || !c) throw new Error('need 3 survivors');
    renderCard({ ...a, info: { ...a.info, relationships: { [b.id]: 45, [c.id]: 90 } } });
    const list = screen.getByRole('list', { name: 'Relationships' });
    expect(list.children[0]).toHaveTextContent(`${fullName(c)}Partners90`);
    expect(list.children[1]).toHaveTextContent(`${fullName(b)}Friend45`);
  });
});

describe('SurvivorCard item details', () => {
  it('shows how long food has left, and full details on hover', async () => {
    // newGame starts the store at turn 0, so bread found at turn 0 has its full shelf life.
    renderCard({ ...human, inventory: addItem(addItem([], 'bread', 2, 0), 'pistol') });
    const list = screen.getByRole('list', { name: 'Inventory' });
    // Weapons are listed before food.
    expect(list.children[0]).toHaveTextContent(
      `PistolFirearm${ITEMS.pistol.damage} + ${skillValue(human, 'firearms')} dmg80/80`,
    );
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
    renderCard({ ...human, inventory: addItem(addItem([], 'familySedan'), 'cookbook') });
    const list = screen.getByRole('list', { name: 'Inventory' });
    expect(within(list.children[0] as HTMLElement).queryByTestId('item-weight')).toBeNull();
    expect(within(list.children[1] as HTMLElement).getByTestId('item-weight')).toHaveTextContent(
      '0.8 kg',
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
    expect(within(fresh).getByTestId('damage')).toHaveTextContent(
      `${ITEMS.crowbar.damage} + ${skillValue(human, 'meleeWeapons')} dmg`,
    );
    expect(fresh.textContent).not.toMatch(/×/);
  });
});

describe('SurvivorCard equipping', () => {
  it('marks the equipped weapon Equipped, and equips another when its name is clicked', () => {
    renderCard({ ...human, inventory: ensureEquipped(addItem(addItem([], 'pistol'), 'crowbar')) });
    const list = screen.getByRole('list', { name: 'Inventory' });
    const [pistolRow, crowbarRow] = [
      list.children[0] as HTMLElement,
      list.children[1] as HTMLElement,
    ];
    expect(pistolRow).toHaveTextContent('Equipped');
    expect(crowbarRow).not.toHaveTextContent('Equipped');
    // The equipped one isn't a button; the other is.
    expect(within(pistolRow).queryByRole('button', { name: /^Equip/ })).toBeNull();
    fireEvent.click(within(crowbarRow).getByRole('button', { name: 'Equip Crowbar' }));
    const after = screen.getByRole('list', { name: 'Inventory' }).children;
    expect(after[1]).toHaveTextContent('Equipped');
    expect(after[0]).not.toHaveTextContent('Equipped');
  });

  it('disables equipping a broken weapon', () => {
    renderCard({
      ...human,
      inventory: ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 50 },
        { item: 'pistol', quantity: 1, durability: 0 },
      ]),
    });
    expect(screen.getByRole('button', { name: 'Equip Pistol' })).toBeDisabled();
  });
});

describe('SurvivorCard repairing', () => {
  it('repairs a weapon when a repair item’s name is clicked', () => {
    renderCard({
      ...human,
      inventory: ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 40 },
        { item: 'whetstone', quantity: 2 },
      ]),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Repair with Whetstone' }));
    const list = screen.getByRole('list', { name: 'Inventory' });
    expect(within(list).getByTestId('durability')).toHaveTextContent('90/100');
    expect(within(list).getByLabelText('Quantity 1')).toBeInTheDocument();
  });

  it('disables a repair item with nothing of its type to repair', () => {
    renderCard({ ...human, inventory: [{ item: 'ammo', quantity: 1 }] });
    expect(screen.getByRole('button', { name: 'Repair with Ammo' })).toBeDisabled();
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

  it('uses a medicine when its name is clicked', () => {
    const sore: Human = {
      ...human,
      stats: { ...human.stats, trauma: 2, health: 30 },
      inventory: addItem([], 'bandages', 2),
    };
    renderCard(sore);
    const inventory = screen.getByRole('list', { name: 'Inventory' });
    fireEvent.click(within(inventory).getByRole('button', { name: 'Use Bandages' }));
    const after = useGameStore.getState().game.humans[0];
    expect(after?.stats.trauma).toBe(1);
    expect(after?.stats.health).toBe(
      Math.min(statMax(sore, 'health'), 30 + 15 + skillValue(sore, 'medicine')),
    );
    expect(within(inventory).getByLabelText('Quantity 1')).toBeInTheDocument();
  });

  it('disables a medicine when there is nothing to heal, and other items aren’t buttons', () => {
    const fine: Human = {
      ...human,
      stats: { ...human.stats, trauma: 0, health: statMax(human, 'health') },
      inventory: addItem(addItem([], 'bandages'), 'bread'),
    };
    renderCard(fine);
    const inventory = screen.getByRole('list', { name: 'Inventory' });
    expect(within(inventory).getByRole('button', { name: 'Use Bandages' })).toBeDisabled();
    expect(within(inventory).queryByRole('button', { name: /^Use Bread/ })).not.toBeInTheDocument();
  });
});

describe('SurvivorCard rest button', () => {
  it('orders an idle survivor to rest this turn, and cancels it', () => {
    renderRow();
    const card = screen.getByRole('article', { name: fullName(human) });
    expect(within(card).getByTestId('survivor-status')).toHaveTextContent(/Idle/);
    expect(within(card).getByTestId('survivor-status')).not.toHaveClass('text-rest');
    fireEvent.click(within(card).getByRole('button', { name: 'Rest' }));
    expect(useGameStore.getState().rests).toEqual([human.id]);
    const pressed = within(card).getByRole('button', { name: 'Resting' });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    expect(within(card).getByTestId('survivor-status')).toHaveTextContent(/Resting/);
    // Its own colour, unlike idle.
    expect(within(card).getByTestId('survivor-status')).toHaveClass('text-rest');
    // Resting doesn't open the survivor panel.
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(pressed);
    expect(useGameStore.getState().rests).toEqual([]);
  });

  it('is hidden while the survivor is busy', () => {
    renderRow();
    act(() => {
      const { game } = useGameStore.getState();
      useGameStore.setState({
        game: {
          ...game,
          base: { ...game.base, cooking: { cookId: human.id, ingredients: ['cannedBeans'] } },
        },
      });
    });
    const card = screen.getByRole('article', { name: fullName(human) });
    expect(within(card).queryByRole('button', { name: /^Rest/ })).toBeNull();
  });
});

describe('SurvivorCard Luck from a weapon', () => {
  it('shows Luck with the equipped weapon’s bonus, highlighted', () => {
    const base = human.attributes.luck;
    renderCard({
      ...human,
      inventory: [{ item: 'heavensWill', quantity: 1, durability: 140, equipped: true }],
    });
    const luck = screen.getByTestId('attribute-luck');
    expect(luck).toHaveTextContent(String(base + 20));
    expect(luck).toHaveClass('text-success');
  });

  it('shows plain Luck without such a weapon', () => {
    renderCard();
    const luck = screen.getByTestId('attribute-luck');
    expect(luck).toHaveTextContent(String(human.attributes.luck));
    expect(luck).not.toHaveClass('text-success');
  });
});

describe('SurvivorCard Stealth from a weapon', () => {
  it('shows Stealth with Sharkha’s bonus, highlighted', () => {
    renderCard({
      ...human,
      inventory: [{ item: 'sharkha', quantity: 1, durability: 90, equipped: true }],
    });
    const stealth = screen.getByTestId('skill-stealth');
    expect(stealth).toHaveTextContent(
      String(Math.min(100, skillValue(human, 'stealth') + ITEMS.sharkha.skillBonus.stealth)),
    );
    expect(stealth).toHaveClass('text-success');
  });
});

describe('eating and drinking with one click', () => {
  const hungry: Human = {
    ...human,
    inventory: [{ item: 'cannedBeans', quantity: 20 }],
    stats: { ...human.stats, hunger: 0, thirst: statMax(human, 'thirst') },
  };
  const storedHunger = () => useGameStore.getState().game.humans[0]?.stats.hunger;

  it('fills hunger from the card’s quick stats', async () => {
    renderRow(hungry);
    fireEvent.click(screen.getByRole('button', { name: 'Eat until full' }));
    expect(storedHunger()).toBe(statMax(human, 'hunger'));
    // Thirst is already full: nothing to do, and the button says why.
    const drink = screen.getByRole('button', { name: 'Drink until full' });
    expect(drink).toBeDisabled();
    expect(await tipOf(drink)).toMatch(/isn’t thirsty/);
    // Using it didn't open the panel.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fills hunger from the bar in the full panel', () => {
    renderCard(hungry);
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    fireEvent.click(within(panel).getByRole('button', { name: 'Eat until full' }));
    expect(storedHunger()).toBe(statMax(human, 'hunger'));
  });
});

describe('Restore all', () => {
  const needy: Human = {
    ...human,
    inventory: [
      { item: 'cannedBeans', quantity: 20 },
      { item: 'firstAidKit', quantity: 5 },
    ],
    stats: { ...human.stats, health: 1, hunger: 0, thirst: statMax(human, 'thirst') },
  };

  it('fills health and hunger together in the panel, skipping what is already full', () => {
    renderCard(needy);
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    fireEvent.click(within(panel).getByRole('button', { name: 'Restore all' }));
    const after = useGameStore.getState().game.humans[0]?.stats;
    expect(after?.hunger).toBe(statMax(human, 'hunger'));
    expect(after?.health).toBeGreaterThan(1);
  });

  it('is disabled when there is nothing to restore', () => {
    renderCard({ ...human, inventory: [] });
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    expect(within(panel).getByRole('button', { name: 'Restore all' })).toBeDisabled();
  });
});

describe('SurvivorCard equipped weapon', () => {
  it('is named on the card, also when a picture takes the place of its drawing', () => {
    renderRow({
      ...human,
      thumbnail: 'data:image/png;base64,AAAA',
      inventory: [{ item: 'crowbar', quantity: 1, durability: 7, equipped: true }],
    });
    expect(screen.getByTestId('card-weapon')).toHaveTextContent(`Weapon: ${ITEMS.crowbar.name}`);
  });

  it('says Bare fists on the card without one', () => {
    renderRow({ ...human, inventory: [] });
    expect(screen.getByTestId('card-weapon')).toHaveTextContent('Weapon: Bare fists');
    expect(screen.queryByTestId('card-durability')).toBeNull();
  });

  it.each([
    [1, 'text-muted'],
    [0.5, 'text-warn'],
    [0.2, 'text-danger'],
  ])('shows its durability on the card, at %d of the maximum in %s', (fraction, tone) => {
    const max = ITEMS.crowbar.durability;
    const durability = max * fraction;
    renderRow({
      ...human,
      inventory: [{ item: 'crowbar', quantity: 1, durability, equipped: true }],
    });
    const shown = screen.getByTestId('card-durability');
    expect(shown).toHaveTextContent(`Durability: ${durability}/${max}`);
    expect(shown).toHaveClass(tone);
  });

  it('is named, with its durability in the list, in the survivor’s sheet', () => {
    renderCard({
      ...human,
      inventory: [{ item: 'crowbar', quantity: 1, durability: 7, equipped: true }],
    });
    const panel = screen.getByRole('dialog', { name: fullName(human) });
    expect(panel).toHaveTextContent(`Weapon${ITEMS.crowbar.name}`);
    expect(within(panel).getByTestId('durability')).toHaveTextContent(
      `7/${ITEMS.crowbar.durability}`,
    );
  });

  it('says Bare fists without one', () => {
    renderCard({ ...human, inventory: [] });
    expect(screen.getByRole('dialog', { name: fullName(human) })).toHaveTextContent(
      'WeaponBare fists',
    );
  });
});
