// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { FACILITIES } from '@/content';
import { newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { FacilitiesSection } from './FacilitiesSection';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(
    <Tooltip.Provider>
      <FacilitiesSection />
    </Tooltip.Provider>,
  );
  return screen.getByRole('region', { name: 'Facilities' });
};

const withBase = (base: Partial<GameState['base']>): GameState => {
  const game = newGame('FACILITIES-SECTION');
  return { ...game, base: { ...game.base, ...base } };
};

describe('FacilitiesSection', () => {
  it('counts facilities under construction towards the slots used', () => {
    const section = show(
      withBase({
        facilities: ['latrine', 'watchtower'],
        construction: [{ facility: 'kitchen', builderId: null, workDone: 0, spent: {} }],
      }),
    );
    expect(section).toHaveTextContent('Facilities 3/10');
    expect(section).not.toHaveTextContent('Nothing built yet.');
  });

  it('lists the built facilities, with what each does on hover', async () => {
    const section = show(withBase({ facilities: ['latrine', 'watchtower'] }));
    const built = within(section).getByRole('list', { name: 'Built facilities' });
    expect(
      within(built)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Latrine', 'Watchtower']);
    expect(within(section).queryByRole('list', { name: 'Under construction' })).toBeNull();
    fireEvent.focus(within(built).getByText('Watchtower'));
    expect((await screen.findAllByText(FACILITIES.watchtower.description)).length).toBeGreaterThan(
      0,
    );
  });

  it('lists each construction in progress', () => {
    const section = show(
      withBase({
        construction: [
          { facility: 'kitchen', builderId: null, workDone: 0, spent: {} },
          { facility: 'latrine', builderId: null, workDone: 1, spent: {} },
        ],
      }),
    );
    const building = within(section).getByRole('list', { name: 'Under construction' });
    expect(within(building).getByRole('listitem', { name: 'Building Kitchen' })).toBeVisible();
    expect(within(building).getByRole('listitem', { name: 'Building Latrine' })).toBeVisible();
    expect(within(section).queryByRole('list', { name: 'Built facilities' })).toBeNull();
    expect(section).not.toHaveTextContent('Nothing built yet.');
  });
});
