// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CONSTRUCTION_MATERIALS, ITEMS } from '@/content';
import { addItem, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { MaterialCounts } from './MaterialCounts';

const show = (game: GameState) => {
  useGameStore.setState({ game });
  render(
    <Tooltip.Provider>
      <MaterialCounts />
    </Tooltip.Provider>,
  );
  return screen.getByRole('list', { name: 'Base materials' });
};

/** A run where the first survivor carries 5 wood and the second carries 2. */
function setup(): GameState {
  const game = newGame('MATERIAL-COUNTS');
  return {
    ...game,
    baseInventory: addItem(addItem([], 'wood', 3), 'components', 1),
    humans: game.humans.map((h, i) => ({
      ...h,
      inventory: i === 0 ? addItem([], 'wood', 5) : i === 1 ? addItem([], 'wood', 2) : [],
    })),
  };
}

describe('MaterialCounts', () => {
  it('shows one count per construction material, in order', () => {
    const list = show(setup());
    const labels = within(list)
      .getAllByRole('listitem')
      .map((li) => li.firstElementChild?.getAttribute('aria-label'));
    expect(labels).toEqual(
      CONSTRUCTION_MATERIALS.map((m) => {
        const total = m === 'wood' ? 10 : m === 'components' ? 1 : 0;
        return `${ITEMS[m].name}: ${total}`;
      }),
    );
  });

  it('dims materials the base has none of', () => {
    const list = show(setup());
    expect(within(list).getByLabelText('Wood: 10')).toHaveClass('text-ink');
    expect(within(list).getByLabelText('Machine Parts: 0')).toHaveClass('text-faint');
  });

  it('leaves out what survivors away on a mission carry', () => {
    const game = setup();
    const away = game.humans[0];
    const location = game.locations[0];
    if (!away || !location) throw new Error('bad test game');
    const list = show({
      ...game,
      missions: [
        { id: 'm1', kind: 'scout', locationId: location.id, humanIds: [away.id], startedAtTurn: 0 },
      ],
    });
    expect(within(list).getByLabelText('Wood: 5')).toBeInTheDocument(); // 3 stored + 2 carried
  });

  it('explains the split and what the material is for on hover', async () => {
    const list = show(setup());
    fireEvent.focus(within(list).getByLabelText('Wood: 10'));
    expect(
      (await screen.findAllByText('3 in storage + 7 carried by survivors at the base')).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(ITEMS.wood.description).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Used to build facilities.').length).toBeGreaterThan(0);
  });
});
