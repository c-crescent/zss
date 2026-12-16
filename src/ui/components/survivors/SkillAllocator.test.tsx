// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import { MAX_TRAINED_RANKS, newGame, skillValue, type GameState, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SkillAllocator } from './SkillAllocator';

const fresh = newGame('UI-ALLOCATE');

/** h1 with `points` skill points and Stealth 2 trained points from the cap (MAX_TRAINED_RANKS). */
function setup(points = 5): Human {
  const first = fresh.humans[0] as Human;
  const h: Human = {
    ...first,
    stats: { ...first.stats, skillPoints: points },
    trainedSkills: { ...first.trainedSkills, stealth: MAX_TRAINED_RANKS - 2 },
  };
  useGameStore.setState({
    game: { ...fresh, humans: [h, ...fresh.humans.slice(1)] },
    orders: [],
    survivorPanel: null,
  });
  return h;
}

const me = (): Human => useGameStore.getState().game.humans[0] as Human;
const add = (skill: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Add a point to ${skill}` }));
const remove = (skill: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Remove a point from ${skill}` }));
const left = () => screen.getByTestId('points-left');

describe('SkillAllocator', () => {
  it('starts with nothing planned: − buttons, Reset and Spend disabled', () => {
    const h = setup();
    render(<SkillAllocator human={h} />);
    expect(
      screen.getByRole('region', { name: `Spend ${h.info.firstName}'s skill points` }),
    ).toBeInTheDocument();
    expect(left()).toHaveTextContent('5');
    expect(screen.getByRole('button', { name: 'Remove a point from Charm' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Spend 0 points' })).toBeDisabled();
  });

  it('plans points with + and −, showing the extra next to the skill', () => {
    const h = setup();
    render(<SkillAllocator human={h} />);
    add('Charm');
    add('Charm');
    const row = screen
      .getByRole('button', { name: 'Add a point to Charm' })
      .closest('li') as HTMLElement;
    expect(row).toHaveTextContent(`${skillValue(h, 'charm')} +2`);
    expect(left()).toHaveTextContent('3');
    remove('Charm');
    expect(row).toHaveTextContent(`${skillValue(h, 'charm')} +1`);
    expect(screen.getByRole('button', { name: 'Spend 1 point' })).toBeEnabled();
    // Nothing is spent until Spend is pressed.
    expect(me().stats.skillPoints).toBe(5);
  });

  it('stops adding to a skill once it has no room left', () => {
    const h = setup();
    render(<SkillAllocator human={h} />);
    add('Stealth');
    add('Stealth');
    expect(screen.getByRole('button', { name: 'Add a point to Stealth' })).toBeDisabled();
    expect(left()).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: 'Add a point to Charm' })).toBeEnabled();
  });

  it('Reset clears the plan', () => {
    const h = setup();
    render(<SkillAllocator human={h} />);
    add('Charm');
    add('Barter');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(left()).toHaveTextContent('5');
    expect(screen.getByRole('button', { name: 'Spend 0 points' })).toBeDisabled();
  });

  it('Spend applies the plan to the survivor in the store', () => {
    const h = setup();
    const { rerender } = render(<SkillAllocator human={h} />);
    add('Charm');
    add('Barter');
    add('Barter');
    fireEvent.click(screen.getByRole('button', { name: 'Spend 3 points' }));
    expect(me().stats.skillPoints).toBe(2);
    expect(me().trainedSkills.charm).toBe(h.trainedSkills.charm + 1);
    expect(me().trainedSkills.barter).toBe(h.trainedSkills.barter + 2);
    rerender(<SkillAllocator human={me()} />);
    expect(left()).toHaveTextContent('2');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the reason and keeps the plan when spending is refused', () => {
    const h = setup(5);
    // The store's copy has fewer points than the one shown (e.g. spent elsewhere).
    useGameStore.setState((s) => ({
      game: {
        ...s.game,
        humans: [{ ...h, stats: { ...h.stats, skillPoints: 1 } }, ...s.game.humans.slice(1)],
      },
    }));
    render(<SkillAllocator human={h} />);
    add('Charm');
    add('Charm');
    fireEvent.click(screen.getByRole('button', { name: 'Spend 2 points' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${h.info.firstName} only has 1 points to spend.`,
    );
    expect(left()).toHaveTextContent('3');
    expect(me().stats.skillPoints).toBe(1);
  });

  it('cannot spend once the run is over', () => {
    const h = setup();
    const over: GameState = { ...useGameStore.getState().game, humans: [] };
    useGameStore.setState({ game: over });
    render(<SkillAllocator human={h} />);
    add('Charm');
    expect(screen.getByRole('button', { name: 'Spend 1 point' })).toBeDisabled();
  });
});
