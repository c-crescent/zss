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
        facilities: ['garden', 'watchtower'],
        construction: [
          { facility: 'kitchen', toLevel: 1, builderId: null, workDone: 0, spent: {} },
        ],
      }),
    );
    expect(section).toHaveTextContent('3/10');
    expect(section).not.toHaveTextContent('Nothing built yet.');
  });

  it('lists the built facilities, with what each does on hover', async () => {
    const section = show(withBase({ facilities: ['diningArea', 'watchtower'] }));
    const built = within(section).getByRole('list', { name: 'Built facilities' });
    expect(
      within(built)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Dining AreaLv 1/2Upgrade', 'WatchtowerLv 1/2Upgrade']); // each can be upgraded...
    expect(within(built).getByRole('button', { name: /Demolish.*Watchtower/ })).toBeEnabled(); // ...or demolished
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
          { facility: 'kitchen', toLevel: 1, builderId: null, workDone: 0, spent: {} },
          { facility: 'garden', toLevel: 1, builderId: null, workDone: 1, spent: {} },
        ],
      }),
    );
    const building = within(section).getByRole('list', { name: 'Under construction' });
    expect(within(building).getByRole('listitem', { name: 'Building Kitchen' })).toBeVisible();
    expect(within(building).getByRole('listitem', { name: 'Building Garden' })).toBeVisible();
    expect(within(section).queryByRole('list', { name: 'Built facilities' })).toBeNull();
    expect(section).not.toHaveTextContent('Nothing built yet.');
  });

  it('shows when the garden will first harvest, then that it is harvesting', async () => {
    const growing = {
      ...withBase({ facilities: ['garden'], builtAtTurn: { garden: 0 } }),
      turnsElapsed: 4,
    };
    show(growing);
    fireEvent.focus(screen.getByTestId('facility-garden'));
    expect((await screen.findAllByText(/^First harvest in /)).length).toBeGreaterThan(0);
  });

  it('says a ready garden is harvesting', async () => {
    const ready = {
      ...withBase({ facilities: ['garden'], builtAtTurn: { garden: 0 } }),
      turnsElapsed: 30,
    };
    show(ready);
    fireEvent.focus(screen.getByTestId('facility-garden'));
    expect(
      (await screen.findAllByText('Harvesting: about 0.8 vegetables a day.')).length,
    ).toBeGreaterThan(0);
  });

  it('demolishes a built facility after asking, showing what comes back', () => {
    const section = show(withBase({ facilities: ['kitchen'], levels: { kitchen: 1 } }));
    fireEvent.click(within(section).getByRole('button', { name: 'Demolish Kitchen' }));
    const dialog = screen.getByRole('dialog', { name: 'Demolish the Kitchen?' });
    expect(dialog).toHaveTextContent('Recovers 3 Wood, 3 Components, 1 Machine Parts');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Demolish' }));
    expect(useGameStore.getState().game.base.construction).toEqual([
      { facility: 'kitchen', toLevel: 1, builderId: null, workDone: 0, spent: {}, demolish: true },
    ]);
    expect(screen.getByRole('listitem', { name: 'Demolishing Kitchen' })).toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: 'Demolish Kitchen' })).toBeNull();
  });
});
