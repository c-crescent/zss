// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ItemId } from '@/content';
import {
  addItem,
  experienceToNextLevel,
  fullName,
  newGame,
  totalFortification,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BasePanel } from './BasePanel';

const show = (game: GameState, open = true) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  const onOpenChange = vi.fn();
  render(
    <Tooltip.Provider>
      <BasePanel open={open} onOpenChange={onOpenChange} />
    </Tooltip.Provider>,
  );
  return onOpenChange;
};

const panel = () => screen.getByRole('dialog', { name: 'Base' });

/** Sends `humanIds` off scouting the first location. */
const away = (game: GameState, humanIds: string[]): GameState => {
  const location = game.locations[0];
  if (!location) throw new Error('no locations');
  return {
    ...game,
    missions: [{ id: 'm1', kind: 'scout', locationId: location.id, humanIds, startedAtTurn: 0 }],
  };
};

describe('BasePanel', () => {
  it('renders nothing while closed', () => {
    show(newGame('BASE-PANEL'), false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sums up the base: survivors, fortification and who is home', () => {
    const game = newGame('BASE-PANEL');
    show(game);
    const subtitle = panel();
    expect(subtitle).toHaveTextContent(`${game.humans.length}/10 survivors`);
    expect(within(subtitle).getByTestId('fortification')).toHaveTextContent(
      String(totalFortification(game).result),
    );
    expect(subtitle).toHaveTextContent(
      `Home: ${game.humans.map((h) => h.info.firstName).join(', ')}`,
    );
    expect(within(panel()).getByRole('list', { name: 'Base materials' })).toBeInTheDocument();
    expect(within(panel()).getByRole('region', { name: 'Facilities' })).toBeInTheDocument();
    expect(within(panel()).queryByRole('region', { name: 'Fortifying' })).not.toBeInTheDocument();
  });

  it('leaves survivors away on a mission out of Home', () => {
    const game = newGame('BASE-PANEL');
    const [first, ...rest] = game.humans;
    if (!first) throw new Error('no survivors');
    show(away(game, [first.id]));
    expect(panel()).toHaveTextContent(`Home: ${rest.map((h) => h.info.firstName).join(', ')}`);
    expect(panel()).toHaveTextContent(`${game.humans.length}/10 survivors`); // still in the group
  });

  it('says nobody is home when everyone is away', () => {
    const game = newGame('BASE-PANEL');
    show(
      away(
        game,
        game.humans.map((h) => h.id),
      ),
    );
    expect(panel()).toHaveTextContent('Home: nobody');
  });

  it('shows the inventory with its item count, or that nothing is stored', () => {
    const game = newGame('BASE-PANEL');
    show({ ...game, baseInventory: addItem(addItem([], 'cookbook', 2), 'bandages', 3) });
    const inventory = within(panel()).getByRole('region', { name: 'Base inventory section' });
    expect(inventory).toHaveTextContent('5 items');
    const list = within(inventory).getByRole('list', { name: 'Base inventory' });
    expect(list).toHaveTextContent('Cookbook');
    expect(list).toHaveTextContent('Bandages');
  });

  it('says nothing is stored when the base inventory is empty', () => {
    show({ ...newGame('BASE-PANEL'), baseInventory: [] });
    const inventory = within(panel()).getByRole('region', { name: 'Base inventory section' });
    expect(inventory).toHaveTextContent('0 items');
    expect(inventory).toHaveTextContent('Nothing stored.');
    expect(within(inventory).queryByRole('list')).toBeNull();
  });

  it('explains the fortification total on hover', async () => {
    const game = newGame('BASE-PANEL');
    show(game);
    const total = totalFortification(game);
    const shown = within(panel()).getByTestId('fortification');
    fireEvent.focus(within(shown).getByText(String(total.result)));
    expect(
      (await screen.findAllByText(`= ${total.working} = ${total.result}`)).length,
    ).toBeGreaterThan(0);
  });

  it('has the jobs above the rooms in one column, and storage in another', () => {
    show(newGame('BASE-PANEL-COLUMNS'));
    const part = (name: string) => within(panel()).getByRole('region', { name });
    const column = (el: Element) => el.closest('[data-scroll]');
    const [jobs, rooms, storage] = [
      part('Jobs'),
      part('Facilities'),
      part('Base inventory section'),
    ];
    expect(column(jobs)).not.toBeNull();
    expect(column(rooms)).toBe(column(jobs));
    expect(column(storage)).not.toBe(column(jobs));
    expect(jobs.compareDocumentPosition(rooms)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('asks to close from its Close button', () => {
    const onOpenChange = show(newGame('BASE-PANEL'));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('BasePanel: store all materials', () => {
  /** Opens the Store items menu. */
  const openStoreMenu = async () => {
    fireEvent.keyDown(within(panel()).getByRole('button', { name: 'Store items…' }), {
      key: 'Enter',
    });
    return screen.findByRole('menu');
  };

  const carrying = (items: [ItemId, number][]): GameState => {
    const base = newGame('BASE-PANEL-STORE');
    return {
      ...base,
      baseInventory: [],
      humans: base.humans.map((h, i) => ({
        ...h,
        inventory:
          i === 0
            ? items.reduce(
                (inv, [item, n]) => addItem(inv, item, n),
                [] as GameState['baseInventory'],
              )
            : [],
      })),
    };
  };

  it('stores everything everyone at the base carries, from the Everything choice', async () => {
    show(
      carrying([
        ['wood', 2],
        ['cannedBeans', 3],
        ['bandages', 1],
      ]),
    );
    const menu = await openStoreMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Everything/ }));
    const next = useGameStore.getState().game;
    expect(next.humans.every((h) => h.inventory.length === 0)).toBe(true);
    expect(next.baseInventory.map((s) => s.item).sort()).toEqual([
      'bandages',
      'cannedBeans',
      'wood',
    ]);
  });

  it('stores one category only, and shows how many items each choice would move', async () => {
    show(
      carrying([
        ['wood', 2],
        ['cannedBeans', 3],
        ['bandages', 1],
      ]),
    );
    const menu = await openStoreMenu();
    expect(within(menu).getByRole('menuitem', { name: /^Everything\s*6$/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /^Materials\s*2$/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /^Food\s*3$/ })).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Food/ }));
    const next = useGameStore.getState().game;
    expect(next.baseInventory.map((s) => s.item)).toEqual(['cannedBeans']);
    expect(next.humans[0]?.inventory.map((s) => s.item).sort()).toEqual(['bandages', 'wood']);
  });

  it('stays open after a choice, so several categories can be stored in a row', async () => {
    show(
      carrying([
        ['wood', 2],
        ['cannedBeans', 3],
      ]),
    );
    const menu = await openStoreMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Food/ }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /^Materials/ }));
    expect(
      useGameStore
        .getState()
        .game.baseInventory.map((s) => s.item)
        .sort(),
    ).toEqual(['cannedBeans', 'wood']);
  });

  it('greys out categories nobody at the base carries, saying why', async () => {
    show(carrying([['wood', 2]]));
    const menu = await openStoreMenu();
    const weapons = within(menu).getByRole('menuitem', { name: /^Weapons/ });
    expect(weapons).toHaveAttribute('aria-disabled', 'true');
    fireEvent.focus(weapons);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Nobody at the base is carrying weapons.',
    );
    expect(within(menu).getByRole('menuitem', { name: /^Materials/ })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('is disabled when nobody at the base carries anything', () => {
    show(carrying([]));
    expect(within(panel()).getByRole('button', { name: 'Store items…' })).toBeDisabled();
  });
});

describe('Base inventory filter', () => {
  const stocked = (): GameState => ({
    ...newGame('BASE-PANEL-FILTER'),
    baseInventory: addItem(addItem(addItem([], 'wood', 5), 'cannedBeans', 3), 'bandages', 1),
  });
  const list = () => within(panel()).getByRole('list', { name: 'Base inventory' });
  const chips = () => within(panel()).getByRole('group', { name: 'Filter inventory by type' });

  it('keeps the panel a reasonable height, so filtering a small type does not make it jump', () => {
    show(stocked());
    // A tall sheet takes all the height there is, whatever the list holds.
    expect(panel()).toHaveClass('is-tall');
  });

  it('offers All and each type that is stored, with counts', () => {
    show(stocked());
    const labels = within(chips())
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(labels).toEqual(
      ['All 9', 'Consumables 0'].slice(0, 1).concat(['Materials 5', 'Food 3', 'Medicine 1']),
    );
    expect(within(chips()).getByRole('button', { name: /^All/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(list()).getAllByRole('listitem')).toHaveLength(3);
  });

  it('lists only the chosen type, and goes back to everything when picked again', () => {
    show(stocked());
    fireEvent.click(within(chips()).getByRole('button', { name: /^Food/ }));
    expect(within(chips()).getByRole('button', { name: /^Food/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const rows = within(list()).getAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Canned Beans');
    fireEvent.click(within(chips()).getByRole('button', { name: /^Food/ }));
    expect(within(list()).getAllByRole('listitem')).toHaveLength(3);
  });

  it('shows everything again if the chosen type runs out', () => {
    show(stocked());
    fireEvent.click(within(chips()).getByRole('button', { name: /^Medicine/ }));
    expect(within(list()).getAllByRole('listitem')).toHaveLength(1);
    // The last bandage is used up elsewhere.
    act(() => {
      useGameStore.setState((s) => ({
        game: {
          ...s.game,
          baseInventory: s.game.baseInventory.filter((x) => x.item !== 'bandages'),
        },
      }));
    });
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
    expect(within(chips()).getByRole('button', { name: /^All/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('only filters the display: the stored stacks keep their own places', () => {
    show(stocked());
    fireEvent.click(within(chips()).getByRole('button', { name: /^Materials/ }));
    expect(useGameStore.getState().game.baseInventory).toHaveLength(3);
  });
});

describe('Generator controls', () => {
  const withGenerator = (): GameState => {
    const game = newGame('BASE-PANEL');
    return {
      ...game,
      baseInventory: addItem([], 'gasCan', 2),
      base: {
        ...game.base,
        facilities: ['generator'],
        builtAtTurn: { generator: 0 },
        levels: { generator: 1 },
      },
    };
  };

  it('feeds a Gas Can in and switches the Generator off and on', () => {
    show(withGenerator());
    const facilities = within(panel()).getByRole('region', { name: 'Facilities' });
    expect(within(facilities).getByTestId('generator-fuel')).toHaveTextContent('No fuel');
    fireEvent.click(
      within(facilities).getByRole('button', { name: 'Fuel the Generator with a Gas Can' }),
    );
    expect(useGameStore.getState().game.base.generator.fuelTurns).toBe(8);
    expect(within(facilities).getByTestId('generator-fuel')).toHaveTextContent('2 days of fuel');
    const toggle = within(facilities).getByRole('button', { name: 'Generator on' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);
    expect(useGameStore.getState().game.base.generator.on).toBe(false);
    expect(within(facilities).getByTestId('generator-fuel')).toHaveTextContent('off');
  });

  it('shows the power on only while the Generator runs', () => {
    show(withGenerator());
    const power = within(panel()).getByTestId('base-panel-power');
    expect(power).toHaveTextContent('Off');
    fireEvent.click(
      within(panel()).getByRole('button', { name: 'Fuel the Generator with a Gas Can' }),
    );
    expect(power).toHaveTextContent('On');
  });

  it('isn’t shown before the Generator is built', () => {
    show(newGame('BASE-PANEL'));
    expect(within(panel()).queryByTestId('generator-fuel')).not.toBeInTheDocument();
  });
});

describe('Training section', () => {
  const withGym = (level = 1): GameState => {
    const game = newGame('BASE-PANEL');
    return {
      ...game,
      base: {
        ...game.base,
        facilities: ['trainingArea'],
        builtAtTurn: { trainingArea: 0 },
        levels: { trainingArea: level },
      },
    };
  };
  const section = () => within(panel()).getByRole('region', { name: 'Training' });

  it('asks for a Training Area until one is built', () => {
    show(newGame('BASE-PANEL'));
    expect(section()).toHaveTextContent('Build a Training Area to train.');
  });

  it('assigns a trainee, shows them training, and stops them', () => {
    const game = withGym(2);
    show(game);
    const first = game.humans[0];
    if (!first) throw new Error('no survivor');
    fireEvent.change(within(section()).getByRole('combobox', { name: 'Trainee' }), {
      target: { value: first.id },
    });
    expect(useGameStore.getState().game.base.traineeId).toBe(first.id);
    expect(section()).toHaveTextContent('is training');
    expect(section()).toHaveTextContent('chance of +1 attribute a turn');
    fireEvent.click(within(section()).getByRole('button', { name: /^Stop .* training$/ }));
    expect(useGameStore.getState().game.base.traineeId).toBeNull();
  });

  it('lists free survivors first, marks a busy one, and lets them be picked anyway', () => {
    const game = withGym();
    const [first, second] = game.humans;
    if (!first || !second) throw new Error('need survivors');
    // The first survivor is crafting, so busy.
    show({
      ...game,
      base: {
        ...game.base,
        facilities: ['trainingArea', 'workshop'],
        crafting: { crafterId: first.id, item: 'ammo', workDone: 0, spent: {} },
      },
    });
    const select = within(section()).getByRole('combobox', { name: 'Trainee' });
    const options = within(select)
      .getAllByRole('option')
      .map((o) => o.textContent);
    // Each option shows level and experience; a busy survivor is marked so.
    const label = (h: (typeof game.humans)[number]) =>
      `${fullName(h)} · Lv ${h.stats.level} · ${h.stats.experience}/${experienceToNextLevel(h.stats.level)} XP`;
    expect(options.slice(1)).toEqual([
      ...game.humans.filter((h) => h.id !== first.id).map(label),
      `${label(first)} (busy)`,
    ]);
    fireEvent.change(select, { target: { value: first.id } });
    const after = useGameStore.getState().game.base;
    expect(after.traineeId).toBe(first.id);
    expect(after.crafting?.crafterId).toBeNull(); // taken off crafting
  });
});
