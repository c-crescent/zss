// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen, within } from '@testing-library/react';
import { newGame, statMax, type Human } from '@/sim';
import { QuickStats } from './QuickStats';

const base = newGame('UI-QUICK').humans[0] as Human;

describe('QuickStats', () => {
  it('shows health, stamina, hunger and thirst as numbers with their max', () => {
    render(<QuickStats human={base} />, { wrapper: Tooltip.Provider });
    const list = screen.getByRole('definition', { name: /^Health/ }).closest('dl') as HTMLElement;
    expect(list).toHaveAccessibleName('Vital stats');
    for (const [stat, label] of [
      ['health', 'Health'],
      ['stamina', 'Stamina'],
      ['hunger', 'Hunger'],
      ['thirst', 'Thirst'],
    ] as const) {
      const max = statMax(base, stat);
      const value = within(list).getByLabelText(`${label} ${base.stats[stat]} of ${max}`);
      expect(value).toHaveTextContent(String(base.stats[stat]));
      expect(within(list).getByText(label)).toBeInTheDocument();
    }
  });

  it('shows only the stat in the worst shape when there is room for one', () => {
    const { rerender } = render(<QuickStats human={base} single />, { wrapper: Tooltip.Provider });
    expect(screen.getAllByRole('definition')).toHaveLength(1);
    expect(screen.getByLabelText(/^Health /)).toBeInTheDocument(); // all well: health
    rerender(<QuickStats human={{ ...base, stats: { ...base.stats, thirst: 1 } }} single />);
    expect(screen.getAllByRole('definition')).toHaveLength(1);
    expect(screen.getByLabelText(/^Thirst 1 /)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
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
    render(<QuickStats human={h} />, { wrapper: Tooltip.Provider });
    expect(screen.getByLabelText(/^Health /)).toHaveClass('text-ink');
    expect(screen.getByLabelText(/^Stamina /)).toHaveClass('text-warn');
    expect(screen.getByLabelText(/^Hunger /)).toHaveClass('text-danger');
    expect(screen.getByLabelText(/^Thirst /)).toHaveClass('text-danger');
  });
});
