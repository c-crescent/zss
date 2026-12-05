// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { addItem, encumbranceCapacity, newGame, statMax, type Human } from '@/sim';
import { QuickStats } from './QuickStats';

const base = newGame('UI-QUICK').humans[0] as Human;

describe('QuickStats', () => {
  it('shows health, stamina, hunger and thirst as numbers with their max', () => {
    render(<QuickStats human={base} />);
    const list = screen.getByRole('definition', { name: /^Health/ }).closest('dl') as HTMLElement;
    expect(list).toHaveAccessibleName('Vital stats');
    for (const [stat, label, short] of [
      ['health', 'Health', 'HP'],
      ['stamina', 'Stamina', 'STA'],
      ['hunger', 'Hunger', 'HUN'],
      ['thirst', 'Thirst', 'THI'],
    ] as const) {
      const max = statMax(base, stat);
      const value = within(list).getByLabelText(`${label} ${base.stats[stat]} of ${max}`);
      expect(value).toHaveTextContent(String(base.stats[stat]));
      expect(within(list).getByText(short)).toBeInTheDocument();
    }
  });

  it('shows an encumbrance bar, red once over capacity', () => {
    const { rerender } = render(<QuickStats human={base} />);
    const meter = screen.getByRole('meter', { name: 'Encumbrance' });
    expect(meter).toHaveAttribute('aria-valuemax', String(encumbranceCapacity(base)));
    expect(meter).toHaveAttribute('data-tone', 'ok');
    const heavy: Human = { ...base, inventory: addItem([], 'wood', 200) };
    rerender(<QuickStats human={heavy} />);
    expect(screen.getByRole('meter', { name: 'Encumbrance' })).toHaveAttribute(
      'data-tone',
      'danger',
    );
  });

  it('colours each number like the bars: normal, yellow at 50% or less, red at 20% or less', () => {
    const hp = statMax(base, 'health');
    const sta = statMax(base, 'stamina');
    const hun = statMax(base, 'hunger');
    const h: Human = {
      ...base,
      stats: {
        ...base.stats,
        health: hp,
        stamina: Math.floor(sta / 2),
        hunger: Math.floor(hun / 5),
        thirst: 0,
      },
    };
    render(<QuickStats human={h} />);
    expect(screen.getByLabelText(/^Health /)).toHaveClass('text-ink');
    expect(screen.getByLabelText(/^Stamina /)).toHaveClass('text-warn');
    expect(screen.getByLabelText(/^Hunger /)).toHaveClass('text-danger');
    expect(screen.getByLabelText(/^Thirst /)).toHaveClass('text-danger');
  });
});
