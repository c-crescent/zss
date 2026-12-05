// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, buildTime, countItem, fullName, newGame, totalFortification } from '@/sim';
import { duration } from '../../format';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

beforeEach(() => {
  // Enough for a Garden (6 wood, 2 components), but not a Generator.
  const game = newGame('UI-BUILD');
  const baseInventory = addItem(addItem([], 'wood', 8), 'components', 3);
  const humans = game.humans.map((h) => ({ ...h, inventory: [] }));
  useGameStore.setState({ game: { ...game, baseInventory, humans }, orders: [] });
});

/** The Base card on the main board (the short summary). */
const card = () => screen.getByRole('article', { name: 'Base' });
/** The base panel, opening it first if needed. */
const basePanel = () => {
  if (!screen.queryByRole('dialog', { name: 'Base' })) {
    fireEvent.click(within(card()).getByRole('button', { name: 'Open base' }));
  }
  return screen.getByRole('dialog', { name: 'Base' });
};
const closeBase = () => fireEvent.click(within(basePanel()).getByRole('button', { name: 'Close' }));
const openBuild = () => {
  fireEvent.click(within(basePanel()).getByRole('button', { name: 'Build…' }));
  return screen.getByRole('dialog', { name: 'Build a facility' });
};
const closeBuild = () =>
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Build a facility' })).getByRole('button', {
      name: 'Close',
    }),
  );
const option = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole('listitem', { name });
/** Ends the turn (the base panel must be closed to reach the button). */
const endTurn = () => {
  if (screen.queryByRole('dialog', { name: 'Base' })) closeBase();
  fireEvent.click(screen.getByRole('button', { name: /end turn/i }));
  const idle = screen.queryByRole('button', { name: 'Let them idle' });
  if (idle) fireEvent.click(idle);
};

describe('Base', () => {
  it('shows survivor slots, fortification and facility slots on the board', () => {
    render(<App />);
    expect(within(card()).getByTestId('survivor-slots')).toHaveTextContent('3/10');
    // The total: the base's own (0 at the start) plus everyone's fight score.
    expect(within(card()).getByTestId('fortification')).toHaveTextContent(
      String(totalFortification(useGameStore.getState().game).result),
    );
    const summary = within(card()).getByRole('region', { name: 'Facilities summary' });
    expect(summary).toHaveTextContent('0/10');
    expect(summary).toHaveTextContent('Nothing being built.');
  });

  it('keeps the long lists in the base panel, not on the board', () => {
    render(<App />);
    expect(within(card()).queryByRole('list', { name: 'Base inventory' })).toBeNull();
    expect(within(card()).getByTestId('base-item-count')).toHaveTextContent('items stored');
    const panel = basePanel();
    expect(within(panel).getByRole('list', { name: 'Base inventory' })).toBeInTheDocument();
    expect(within(panel).getByRole('region', { name: 'Facilities' })).toHaveTextContent(
      'Nothing built yet.',
    );
    expect(
      within(panel).getByRole('list', { name: 'Base inventory' }).closest('[data-scroll]'),
    ).toHaveClass('overflow-y-auto');
  });
});

describe('Build dialog', () => {
  // Regression: the Build dialog opened behind the base panel it's opened from
  // (the panel is layer 40; dialogs had no layer), so nothing could be built.
  it('opens above the base panel, not behind it', () => {
    render(<App />);
    const layer = (el: HTMLElement) => Number(/\bz-(\d+)\b/.exec(el.className)?.[1] ?? 0);
    const panel = basePanel();
    const build = openBuild();
    expect(layer(build)).toBeGreaterThan(layer(panel));
  });

  it('lists all fourteen facilities with their cost and build time', () => {
    render(<App />);
    const dialog = openBuild();
    expect(within(dialog).getByRole('list', { name: 'Facilities' }).children).toHaveLength(14);
    const garden = option(dialog, 'Garden');
    expect(garden).toHaveTextContent('Wood 6');
    expect(garden).toHaveTextContent('Components 2');
    expect(garden).toHaveTextContent('1 day'); // 4 turns
  });

  it('disables facilities without enough materials, and says what is missing', () => {
    render(<App />);
    const generator = option(openBuild(), 'Generator');
    expect(within(generator).getByRole('button', { name: 'Build' })).toBeDisabled();
    expect(generator).toHaveTextContent(/Needs .* more at the base/);
  });

  it('builds a facility: uses the materials, needs a builder, then finishes', async () => {
    render(<App />);
    fireEvent.click(within(option(openBuild(), 'Garden')).getByRole('button', { name: 'Build' }));
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'wood')).toBe(2);
    expect(countItem(game.baseInventory, 'components')).toBe(1);
    closeBuild();

    // No builder yet: paused, and turns passing don't help.
    const item = () => within(basePanel()).getByRole('listitem', { name: 'Building Garden' });
    expect(item()).toHaveTextContent('Paused: needs a builder');
    endTurn();
    expect(item()).toHaveTextContent('Paused: needs a builder');
    // The board's short list shows it too.
    closeBase();
    expect(within(card()).getByRole('list', { name: 'Being built' })).toHaveTextContent(
      'Garden · paused: needs a builder',
    );

    // Assign a builder from the + list.
    const builder = useGameStore.getState().game.humans[0];
    if (!builder) throw new Error('no survivor');
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Garden' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: new RegExp(fullName(builder)) }));
    expect(item()).toHaveTextContent(fullName(builder));
    const needed = buildTime('garden', builder).result;
    expect(within(item()).getByTestId('time-left')).toHaveTextContent(`${duration(needed)} left`);
    closeBase();
    expect(within(card()).getByRole('list', { name: 'Being built' })).toHaveTextContent(
      `Garden · ${builder.info.firstName}, ${duration(needed)} left`,
    );

    // Their card says what they're doing.
    const survivor = () => screen.getByRole('article', { name: fullName(builder) });
    expect(within(survivor()).getByTestId('survivor-status')).toHaveTextContent('Building Garden');

    for (let i = 0; i < needed; i++) endTurn();
    expect(within(card()).getByRole('region', { name: 'Facilities summary' })).toHaveTextContent(
      '1/10',
    );
    expect(within(survivor()).getByTestId('survivor-status')).toHaveTextContent('At Base');
    const panel = basePanel();
    expect(within(panel).getByRole('list', { name: 'Built facilities' })).toHaveTextContent(
      'Garden',
    );
    expect(within(panel).queryByTestId('under-construction')).toBeNull();
  });

  it('upgrades a built facility from the Build dialog, two columns like before', () => {
    const g = useGameStore.getState().game;
    useGameStore.setState({
      game: {
        ...g,
        baseInventory: addItem(addItem([], 'wood', 20), 'components', 10),
        base: { ...g.base, facilities: ['garden'], levels: { garden: 1 } },
      },
    });
    render(<App />);
    const dialog = openBuild();
    const garden = option(dialog, 'Garden');
    expect(garden).toHaveTextContent('Built · Lv 1/3');
    // Unbuilt facilities still offer Build.
    expect(
      within(option(dialog, 'Well')).getByRole('button', { name: 'Build' }),
    ).toBeInTheDocument();
    fireEvent.click(within(garden).getByRole('button', { name: 'Upgrade Garden to level 2' }));
    expect(useGameStore.getState().game.base.construction).toMatchObject([
      { facility: 'garden', toLevel: 2 },
    ]);
    expect(
      within(option(dialog, 'Garden')).getByRole('button', { name: /Upgrade/ }),
    ).toBeDisabled();
  });

  it('cancels a construction after confirming, giving the materials back', () => {
    render(<App />);
    fireEvent.click(within(option(openBuild(), 'Garden')).getByRole('button', { name: 'Build' }));
    closeBuild();

    fireEvent.click(within(basePanel()).getByRole('button', { name: 'Cancel building Garden' }));
    const confirm = screen.getByRole('dialog', { name: 'Cancel building the Garden?' });
    expect(confirm).toHaveTextContent('6 Wood, 2 Components');

    // "Keep building" leaves it alone...
    fireEvent.click(within(confirm).getByRole('button', { name: 'Keep building' }));
    expect(within(basePanel()).getByTestId('under-construction')).toBeInTheDocument();

    // ...confirming cancels it and refunds everything.
    fireEvent.click(within(basePanel()).getByRole('button', { name: 'Cancel building Garden' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel construction' }));
    expect(within(basePanel()).queryByTestId('under-construction')).toBeNull();
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'wood')).toBe(8);
    expect(countItem(game.baseInventory, 'components')).toBe(3);
  });
});

describe('Static Defence', () => {
  it('shows its points, and offers Repair instead of an upgrade while damaged', () => {
    const { game } = useGameStore.getState();
    useGameStore.setState({
      game: {
        ...game,
        base: {
          ...game.base,
          facilities: ['staticDefence'],
          builtAtTurn: { staticDefence: 0 },
          levels: { staticDefence: 1 },
          staticDefence: 40,
        },
        baseInventory: addItem(
          addItem(addItem(addItem([], 'wood', 5), 'components', 5), 'machineParts', 5),
          'electronicParts',
          5,
        ),
      },
    });
    render(<App />);
    const panel = basePanel();
    expect(within(panel).getByTestId('static-defence')).toHaveTextContent('40/100');
    expect(
      within(panel).queryByRole('button', { name: /Upgrade Static Defence/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Repair Static Defence' }));
    expect(useGameStore.getState().game.base.construction).toEqual([
      expect.objectContaining({ facility: 'staticDefence', repair: true, builderId: null }),
    ]);
    expect(
      within(panel).getByRole('listitem', { name: 'Repairing Static Defence' }),
    ).toHaveTextContent(/Paused: needs a builder/);
    expect(
      within(panel).queryByRole('button', { name: 'Repair Static Defence' }),
    ).not.toBeInTheDocument();
  });
});
