// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newGame, withoutTraits, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SurvivorPanel } from './SurvivorPanel';

/** A trait-free new game where everyone except h1 feels `bond` towards h1. */
function show(bond = 0): GameState {
  const game = withoutTraits(newGame('EXILE-UI'));
  const g: GameState = {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1'
        ? h
        : { ...h, info: { ...h.info, relationships: { ...h.info.relationships, h1: bond } } },
    ),
  };
  useGameStore.setState({ game: g, orders: [], rests: [], tactics: {}, survivorPanel: null });
  return g;
}

const renderPanel = () => {
  render(
    <Tooltip.Provider>
      <SurvivorPanel />
    </Tooltip.Provider>,
  );
  act(() => useGameStore.getState().openSurvivor('h1'));
  return screen.getByRole('dialog');
};

describe('the survivor panel’s Exile button', () => {
  it('asks first, naming who will grieve, then does it and closes the panel', () => {
    show(70);
    const panel = renderPanel();
    fireEvent.click(within(panel).getByRole('button', { name: 'Exile' }));
    const dialog = screen.getByRole('dialog', { name: /^Exile .+\?/ });
    const buddy = useGameStore.getState().game.humans.find((h) => h.id === 'h2');
    expect(dialog).toHaveTextContent(`${buddy?.info.firstName} (+2 trauma, +1 stress)`);
    expect(dialog).toHaveTextContent('can’t be undone');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep them' }));
    expect(useGameStore.getState().game.humans.some((h) => h.id === 'h1')).toBe(true);

    fireEvent.click(within(panel).getByRole('button', { name: 'Exile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exile them' }));
    const state = useGameStore.getState();
    expect(state.game.humans.some((h) => h.id === 'h1')).toBe(false);
    expect(state.game.fallen.at(-1)?.cause).toBe('Exiled');
    expect(state.game.journal.at(-1)?.note).toMatch(/^Exiles /);
    expect(state.survivorPanel).toBeNull();
  });

  it('says nobody was close when nobody was', () => {
    show();
    const panel = renderPanel();
    fireEvent.click(within(panel).getByRole('button', { name: 'Exile' }));
    expect(screen.getByRole('dialog', { name: /^Exile .+\?/ })).toHaveTextContent(
      'Nobody else was close to them.',
    );
  });

  it('can’t exile the last survivor', () => {
    const g = show();
    useGameStore.setState({ game: { ...g, humans: g.humans.filter((h) => h.id === 'h1') } });
    const panel = renderPanel();
    expect(within(panel).getByRole('button', { name: 'Exile' })).toBeDisabled();
  });
});
