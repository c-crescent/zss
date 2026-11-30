// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import { FACILITIES } from '@/content';
import { addItem, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { UpgradeButton } from './UpgradeButton';

// No facility has more than one level yet: give the Kitchen 3 for these tests.
const kitchenDef = FACILITIES.kitchen as { maxLevel?: number };
afterEach(() => {
  delete kitchenDef.maxLevel;
});

const withKitchen = (level: number, materials = true): GameState => {
  const game = newGame('UPGRADE-UI');
  return {
    ...game,
    base: {
      ...game.base,
      facilities: ['kitchen'],
      builtAtTurn: { kitchen: 0 },
      levels: { kitchen: level },
    },
    baseInventory: materials
      ? addItem(addItem(addItem([], 'wood', 10), 'components', 10), 'machineParts', 5)
      : [],
  };
};
const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(<UpgradeButton facility="kitchen" />);
};

describe('UpgradeButton', () => {
  it('shows nothing for a facility with only one level', () => {
    show(withKitchen(1));
    expect(screen.queryByTestId('level-kitchen')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the level and starts an upgrade at half the cost and time', () => {
    kitchenDef.maxLevel = 3;
    show(withKitchen(1));
    expect(screen.getByTestId('level-kitchen')).toHaveTextContent('Lv 1/3');
    const button = screen.getByRole('button', { name: 'Upgrade Kitchen to level 2' });
    expect(button).toHaveAttribute(
      'title',
      'Upgrade to level 2: 3 Wood, 3 Components, 1 Machine Parts, 1 day of work.',
    );
    fireEvent.click(button);
    expect(useGameStore.getState().game.base.construction[0]).toMatchObject({
      facility: 'kitchen',
      toLevel: 2,
    });
  });

  it('is disabled without the materials, and hidden at the top level', () => {
    kitchenDef.maxLevel = 3;
    show(withKitchen(1, false));
    expect(screen.getByRole('button', { name: 'Upgrade Kitchen to level 2' })).toBeDisabled();
  });

  it('has no button once at the highest level', () => {
    kitchenDef.maxLevel = 3;
    show(withKitchen(3));
    expect(screen.getByTestId('level-kitchen')).toHaveTextContent('Lv 3/3');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
