// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, countItem, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { WorkshopSection } from './WorkshopSection';

const base = newGame('WORKSHOP-UI');
const [h1] = base.humans;
if (!h1) throw new Error('no survivors');

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], rests: [], tactics: {}, survivorPanel: null });
  render(<WorkshopSection />, { wrapper: Tooltip.Provider });
  return screen.getByRole('region', { name: 'Workshop' });
};

const withWorkshop = (): GameState => {
  let inventory = base.baseInventory;
  for (const m of ['wood', 'components', 'machineParts', 'electronicParts'] as const) {
    inventory = addItem(inventory, m, 20);
  }
  return {
    ...base,
    base: { ...base.base, facilities: ['generator', 'workshop'] },
    baseInventory: inventory,
  };
};

describe('WorkshopSection', () => {
  it('asks for a Workshop first', () => {
    const section = show({ ...base, base: { ...base.base, facilities: [] } });
    expect(section).toHaveTextContent('Build a Workshop to craft weapons and ammo.');
    expect(within(section).queryByRole('button', { name: 'Craft…' })).not.toBeInTheDocument();
  });

  it('opens the crafting panel with weapon tiers and supplies, and starts a craft', () => {
    const game = withWorkshop();
    const section = show(game);
    fireEvent.click(within(section).getByRole('button', { name: 'Craft…' }));
    const dialog = screen.getByRole('dialog', { name: 'Workshop' });
    for (const group of ['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4', 'Supplies']) {
      fireEvent.click(within(dialog).getByRole('button', { name: group }));
      expect(within(dialog).getByRole('region', { name: group })).toBeInTheDocument();
    }
    const craft = within(dialog).getByRole('button', { name: 'Craft' });
    expect(craft).toBeDisabled();

    const supplies = within(dialog).getByRole('region', { name: 'Supplies' });
    fireEvent.click(within(supplies).getByRole('button', { name: /Ammo/ }));
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Crafter' }), {
      target: { value: h1.id },
    });
    expect(within(dialog).getByTestId('craft-summary')).toHaveTextContent(/Ammo ×6: ready in/);
    fireEvent.click(craft);

    const after = useGameStore.getState().game;
    expect(after.base.crafting?.item).toBe('ammo');
    expect(after.base.crafting?.crafterId).toBe(h1.id);
    expect(countItem(after.baseInventory, 'machineParts')).toBe(
      countItem(game.baseInventory, 'machineParts') - 2,
    );
    expect(screen.queryByRole('dialog', { name: 'Workshop' })).not.toBeInTheDocument();
    expect(section).toHaveTextContent(/is crafting Ammo ×6/);
  });

  it('cancels a craft, giving the materials back', async () => {
    const game = withWorkshop();
    show(game);
    act(() => {
      useGameStore.getState().startCrafting(h1.id, 'crowbar');
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    const after = useGameStore.getState().game;
    expect(after.base.crafting).toBeNull();
    expect(countItem(after.baseInventory, 'wood')).toBe(countItem(game.baseInventory, 'wood'));
  });
});
