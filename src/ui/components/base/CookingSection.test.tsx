// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  addItem,
  countItem,
  fullName,
  mealChances,
  newGame,
  resolveTurn,
  skillValue,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { CookingSection } from './CookingSection';

const base = newGame('COOKING-UI');
const [h1, h2] = base.humans;
if (!h1 || !h2) throw new Error('no survivors');

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
  render(<CookingSection />, { wrapper: Tooltip.Provider });
  return screen.getByRole('region', { name: 'Cooking' });
};

const withKitchen = (): GameState => ({
  ...base,
  base: { ...base.base, facilities: ['kitchen'] },
  baseInventory: addItem(addItem([], 'cannedBeans', 2), 'waterBottle', 1),
});

describe('CookingSection', () => {
  it('asks for a Kitchen first', () => {
    const section = show({ ...base, base: { ...base.base, facilities: [] } });
    expect(section).toHaveTextContent('Build a Kitchen to cook meals.');
    expect(within(section).queryByRole('button', { name: 'Cook' })).not.toBeInTheDocument();
  });

  it('picks a cook and up to two ingredients, then shows the meal in progress', () => {
    const section = show(withKitchen());
    const cookButton = within(section).getByRole('button', { name: 'Cook' });
    expect(cookButton).toBeDisabled();
    expect(within(section).getByTestId('cooking-hint')).toHaveTextContent('Pick a cook.');

    fireEvent.change(within(section).getByLabelText('Cook'), { target: { value: h1.id } });
    expect(within(section).getByTestId('cooking-hint')).toHaveTextContent(
      'Pick at least one ingredient.',
    );
    fireEvent.change(within(section).getByLabelText('Ingredient 1'), {
      target: { value: 'cannedBeans' },
    });
    // One ingredient: only a Simple Meal.
    expect(within(section).getByTestId('cooking-hint')).toHaveTextContent(
      'Just a Simple Meal. Use 2 ingredients for a chance at a Fine or Excellent Meal.',
    );
    fireEvent.change(within(section).getByLabelText('Ingredient 2'), {
      target: { value: 'waterBottle' },
    });
    const { excellent, fine } = mealChances(h1, 2);
    expect(within(section).getByTestId('cooking-hint')).toHaveTextContent(
      `A Simple Meal, plus a Fine Meal (${fine}%) or an Excellent Meal (${excellent}%).`,
    );
    fireEvent.click(cookButton);

    expect(useGameStore.getState().game.base.cooking).toEqual({
      cookId: h1.id,
      ingredients: ['cannedBeans', 'waterBottle'],
    });
    expect(section).toHaveTextContent(`${fullName(h1)}is cooking Canned Beans + Water Bottle`);
    expect(within(section).getByTestId('meal-chances')).toBeInTheDocument();
  });

  it('refuses ingredients the base doesn’t have enough of', () => {
    const section = show({ ...withKitchen(), baseInventory: addItem([], 'waterBottle', 1) });
    fireEvent.change(within(section).getByLabelText('Cook'), { target: { value: h1.id } });
    fireEvent.change(within(section).getByLabelText('Ingredient 1'), {
      target: { value: 'waterBottle' },
    });
    fireEvent.change(within(section).getByLabelText('Ingredient 2'), {
      target: { value: 'waterBottle' },
    });
    expect(within(section).getByRole('button', { name: 'Cook' })).toBeDisabled();
    expect(within(section).getByTestId('cooking-hint')).toHaveTextContent(
      'Not enough Water Bottle in base storage.',
    );
  });

  it('cancels, and the meal appears in base storage when the turn ends', () => {
    const cooking: GameState = {
      ...withKitchen(),
      base: { ...withKitchen().base, cooking: { cookId: h2.id, ingredients: ['cannedBeans'] } },
    };
    const section = show(cooking);
    fireEvent.click(within(section).getByRole('button', { name: 'Cancel' }));
    expect(useGameStore.getState().game.base.cooking).toBeNull();

    const after = resolveTurn(cooking);
    expect(countItem(after.baseInventory, 'simpleMeal')).toBe(1);
    expect(countItem(after.baseInventory, 'cannedBeans')).toBe(1);
  });

  it('lists the best Cooking skill first, and cooking leaves their other job alone', () => {
    const game = withKitchen();
    const humans = game.humans.map((h, i) => ({
      ...h,
      // Cooking skill: h1 lowest, h2 highest, h3 in between (roughly; sorted by the real total below).
      trainedSkills: { ...h.trainedSkills, cooking: [0, 12, 6][i] ?? 0 },
    }));
    const section = show({
      ...game,
      humans,
      base: { ...game.base, traineeId: humans[1]?.id ?? null }, // the best cook is training
    });
    const options = within(within(section).getByLabelText('Cook'))
      .getAllByRole('option')
      .slice(1)
      .map((o) => o.textContent ?? '');
    const trainee = humans[1];
    if (!trainee) throw new Error('no survivor');
    const byCooking = [...humans].sort(
      (a, b) => skillValue(b, 'cooking') - skillValue(a, 'cooking'),
    );
    expect(options).toEqual(byCooking.map((h) => fullName(h))); // nobody marked busy
    fireEvent.change(within(section).getByLabelText('Cook'), { target: { value: trainee.id } });
    fireEvent.change(within(section).getByLabelText('Ingredient 1'), {
      target: { value: 'cannedBeans' },
    });
    fireEvent.click(within(section).getByRole('button', { name: 'Cook' }));
    const state = useGameStore.getState().game.base;
    expect(state.cooking?.cookId).toBe(trainee.id);
    expect(state.traineeId).toBe(trainee.id);
  });
});
