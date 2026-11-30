// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BASE, type MissionKindId } from '@/content';
import {
  addItem,
  countItem,
  GAME_OVER_REASON,
  newGame,
  resolveTurn,
  type GameState,
  type Human,
  type InventoryStack,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { TransferButton } from './TransferButton';

/** h1 carries 6 bandages and a hatchback (stacks 0 and 1). */
function baseGame(): GameState {
  const game = newGame('UI-TRANSFER');
  return {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory: addItem(addItem([], 'bandages', 6), 'hatchback') } : h,
    ),
  };
}

/** h1 sent on a mission to the first location, `distance` turns away, one turn ago. */
function sentOut(
  kind: MissionKindId,
  distance: number,
  locationItems?: InventoryStack[],
): GameState {
  const game = baseGame();
  const loc = game.locations[0];
  if (!loc) throw new Error('no location');
  const located = {
    ...loc,
    distance,
    hidden: { ...loc.hidden, zombies: 'none' as const, npc: null, items: locationItems ?? [] },
  };
  const g = { ...game, locations: [located, ...game.locations.slice(1)] };
  return resolveTurn(g, [{ kind, locationId: located.id, humanIds: ['h1'] }]);
}

const use = (game: GameState) =>
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
const h1 = (): Human => useGameStore.getState().game.humans.find((h) => h.id === 'h1') as Human;
const at = (i: number): InventoryStack => h1().inventory[i] as InventoryStack;

const renderButton = (stackIndex: number) =>
  render(
    <Tooltip.Provider>
      <TransferButton humanId="h1" stack={at(stackIndex)} stackIndex={stackIndex} />
    </Tooltip.Provider>,
  );

describe('TransferButton at the base', () => {
  beforeEach(() => use(baseGame()));

  it('moves a single item straight away, naming where it goes', async () => {
    renderButton(1);
    const button = screen.getByRole('button', {
      name: `Move Volkmann Pixel (hatchback) to ${BASE.name}`,
    });
    fireEvent.focus(button);
    expect(
      (await screen.findAllByText(`Move Volkmann Pixel (hatchback) to ${BASE.name}`)).length,
    ).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(countItem(h1().inventory, 'hatchback')).toBe(0);
    expect(countItem(useGameStore.getState().game.baseInventory, 'hatchback')).toBe(1);
  });

  it('asks how many for a stack, starting in the middle, then moves that many', async () => {
    renderButton(0);
    fireEvent.click(screen.getByRole('button', { name: `Move Bandages to ${BASE.name}` }));
    const dialog = await screen.findByRole('dialog', { name: `Move Bandages to ${BASE.name}` });
    expect(within(dialog).getByRole('slider')).toHaveValue('3');
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Move 5' }));
    expect(countItem(h1().inventory, 'bandages')).toBe(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('TransferButton away from the base', () => {
  it('is disabled while travelling, and says why', async () => {
    use(sentOut('visit', 3));
    renderButton(0);
    const button = screen.getByRole('button', { name: 'Move Bandages' });
    expect(button).toBeDisabled();
    fireEvent.focus(button.parentElement as HTMLElement);
    expect(
      (await screen.findAllByText("Can't drop items while travelling.")).length,
    ).toBeGreaterThan(0);
  });

  it('is disabled for a scout, and says why', async () => {
    use(sentOut('scout', 2)); // 1 turn out, 1 on site, 1 back
    renderButton(0);
    const button = screen.getByRole('button', { name: 'Move Bandages' });
    expect(button).toBeDisabled();
    fireEvent.focus(button.parentElement as HTMLElement);
    expect((await screen.findAllByText("Scouts can't leave items behind.")).length).toBeGreaterThan(
      0,
    );
  });

  it('puts items down at the location being visited', () => {
    use(sentOut('visit', 1));
    const location = useGameStore.getState().game.locations[0];
    renderButton(1);
    fireEvent.click(
      screen.getByRole('button', {
        name: `Move Volkmann Pixel (hatchback) to ${location?.name ?? ''}`,
      }),
    );
    expect(
      countItem(useGameStore.getState().game.locations[0]?.hidden.items ?? [], 'hatchback'),
    ).toBe(1);
  });

  it('refuses to overfill a location’s stack, in the picker', async () => {
    use(sentOut('visit', 1, addItem([], 'bandages', 97)));
    const location = useGameStore.getState().game.locations[0];
    renderButton(0);
    fireEvent.click(
      screen.getByRole('button', { name: `Move Bandages to ${location?.name ?? ''}` }),
    );
    const dialog = await screen.findByRole('dialog');
    // Middle of 1–6 is 3: 97 + 3 = 100, over the 99 cap.
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/can't hold more than 99/);
    expect(within(dialog).getByRole('button', { name: 'Move 3' })).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '2' } });
    expect(within(dialog).queryByRole('alert')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Move 2' })).toBeEnabled();
  });
});

describe('TransferButton once the run is over', () => {
  it('is disabled with the game-over reason', async () => {
    const game = baseGame();
    const stack = game.humans.find((h) => h.id === 'h1')?.inventory[0] as InventoryStack;
    use({ ...game, humans: [] });
    render(
      <Tooltip.Provider>
        <TransferButton humanId="h1" stack={stack} stackIndex={0} />
      </Tooltip.Provider>,
    );
    const button = screen.getByRole('button', { name: /^Move Bandages/ });
    expect(button).toBeDisabled();
    fireEvent.focus(button.parentElement as HTMLElement);
    expect((await screen.findAllByText(GAME_OVER_REASON)).length).toBeGreaterThan(0);
  });
});
