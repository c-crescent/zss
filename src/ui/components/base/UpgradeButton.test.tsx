// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import type { FacilityId } from '@/content';
import { FACILITIES } from '@/content';
import { addItem, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { UpgradeButton } from './UpgradeButton';

/** A Kitchen at `level` (max 2), plus a Dining Area (one level), and the Generator the Kitchen's upgrade needs unless `power` is false. */
const withKitchen = (level: number, materials = true, power = true): GameState => {
  const game = newGame('UPGRADE-UI');
  const facilities: FacilityId[] = [
    'kitchen',
    'diningArea',
    ...(power ? ['generator' as const] : []),
  ];
  return {
    ...game,
    base: {
      ...game.base,
      facilities,
      builtAtTurn: Object.fromEntries(facilities.map((f) => [f, 0])),
      levels: { ...Object.fromEntries(facilities.map((f) => [f, 1])), kitchen: level },
    },
    baseInventory: materials
      ? addItem(addItem(addItem([], 'wood', 10), 'components', 10), 'machineParts', 5)
      : [],
  };
};
const show = (game: GameState, facility: FacilityId = 'kitchen') => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(<UpgradeButton facility={facility} />);
};

describe('UpgradeButton', () => {
  it('shows nothing for a facility with only one level', () => {
    // Every real facility has an upgrade now, so take one away for the test.
    const dining: { maxLevel?: number | undefined } = FACILITIES.diningArea;
    const real = dining.maxLevel;
    dining.maxLevel = undefined;
    try {
      show(withKitchen(1), 'diningArea');
      expect(screen.queryByTestId('level-diningArea')).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
    } finally {
      dining.maxLevel = real;
    }
  });

  it('shows the level and starts an upgrade at half the cost and time', () => {
    show(withKitchen(1));
    expect(screen.getByTestId('level-kitchen')).toHaveTextContent('Lv 1/2');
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

  it('is disabled without the materials', () => {
    show(withKitchen(1, false));
    expect(screen.getByRole('button', { name: 'Upgrade Kitchen to level 2' })).toBeDisabled();
  });

  it('is disabled until a Generator is built, and says so', () => {
    show(withKitchen(1, true, false));
    const button = screen.getByRole('button', { name: 'Upgrade Kitchen to level 2' });
    expect(button).toBeDisabled();
    expect(button.getAttribute('title')).toMatch(/needs a Generator first/);
  });

  it('has no button once at the highest level', () => {
    show(withKitchen(2));
    expect(screen.getByTestId('level-kitchen')).toHaveTextContent('Lv 2/2');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
