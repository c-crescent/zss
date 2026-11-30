// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, fullName, newGame, totalFortification, type GameState } from '@/sim';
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
    expect(subtitle).toHaveTextContent(`Survivors ${game.humans.length}/10`);
    expect(subtitle).toHaveTextContent(`Fortification ${totalFortification(game).result}`);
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
    expect(panel()).toHaveTextContent(`Survivors ${game.humans.length}/10`); // still in the group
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
    show({ ...game, baseInventory: addItem(addItem([], 'rope', 2), 'bandages', 3) });
    const inventory = within(panel()).getByRole('region', { name: 'Base inventory section' });
    expect(inventory).toHaveTextContent('5 items');
    const list = within(inventory).getByRole('list', { name: 'Base inventory' });
    expect(list).toHaveTextContent('Rope');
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
    fireEvent.focus(within(panel()).getByText(/^Fortification/));
    const total = totalFortification(game);
    expect(
      (await screen.findAllByText(`= ${total.working} = ${total.result}`)).length,
    ).toBeGreaterThan(0);
  });

  it('asks to close from its Close button', () => {
    const onOpenChange = show(newGame('BASE-PANEL'));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('BasePanel: store all materials', () => {
  it('moves materials from everyone at the base into storage', () => {
    const base = newGame('BASE-PANEL-MATERIALS');
    const game: GameState = {
      ...base,
      baseInventory: [],
      humans: base.humans.map((h, i) => ({
        ...h,
        inventory: i < 2 ? addItem([], 'wood', 2) : h.inventory.filter((s) => s.item !== 'wood'),
      })),
    };
    show(game);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Store all materials' }));
    const next = useGameStore.getState().game;
    expect(next.baseInventory.find((s) => s.item === 'wood')?.quantity).toBe(4);
    expect(next.humans.slice(0, 2).every((h) => h.inventory.length === 0)).toBe(true);
  });

  it('is disabled when nobody at the base carries materials', () => {
    const game = newGame('BASE-PANEL-MATERIALS');
    show({
      ...game,
      humans: game.humans.map((h) => ({
        ...h,
        inventory: h.inventory.filter((s) => s.item !== 'wood'),
      })),
    });
    expect(within(panel()).getByRole('button', { name: 'Store all materials' })).toBeDisabled();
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

  it('shows a lit bulb by Power in the panel only while the Generator runs', () => {
    show(withGenerator());
    const power = within(panel()).getByTestId('base-panel-power');
    expect(power).toHaveTextContent('Off');
    expect(within(power).queryByRole('img', { name: 'Lights on' })).not.toBeInTheDocument();
    fireEvent.click(
      within(panel()).getByRole('button', { name: 'Fuel the Generator with a Gas Can' }),
    );
    expect(power).toHaveTextContent('On');
    expect(within(power).getByRole('img', { name: 'Lights on' })).toBeInTheDocument();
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

  it('lists free survivors first, marks a busy one *, and lets them be picked anyway', () => {
    const game = withGym();
    const [first, second] = game.humans;
    if (!first || !second) throw new Error('need survivors');
    // The first survivor is cooking, so busy.
    show({
      ...game,
      base: {
        ...game.base,
        facilities: ['trainingArea', 'kitchen'],
        cooking: { cookId: first.id, ingredients: ['cannedBeans'] },
      },
    });
    const select = within(section()).getByRole('combobox', { name: 'Trainee' });
    const options = within(select)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options.slice(1)).toEqual([
      ...game.humans.filter((h) => h.id !== first.id).map(fullName),
      `${fullName(first)} *`,
    ]);
    fireEvent.change(select, { target: { value: first.id } });
    const after = useGameStore.getState().game.base;
    expect(after.traineeId).toBe(first.id);
    expect(after.cooking).toBeNull(); // taken off cooking
  });
});
