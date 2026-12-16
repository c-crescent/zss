// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen } from '@testing-library/react';
import { PipCounter } from './PipCounter';

const renderPips = (value: number, max: number, tip?: string) =>
  render(
    <Tooltip.Provider>
      <PipCounter label="Stress" icon="warn" value={value} max={max} tip={tip} />
    </Tooltip.Provider>,
  );

describe('PipCounter', () => {
  it('shows one pip per point of the max, filling one red pip per point of the value', () => {
    renderPips(2, 5);
    const meter = screen.getByRole('meter', { name: 'Stress' });
    const pips = Array.from(meter.children);
    expect(pips).toHaveLength(5);
    expect(pips.filter((p) => p.classList.contains('bg-danger'))).toHaveLength(2);
    expect(pips.filter((p) => p.classList.contains('bg-hair'))).toHaveLength(3);
    // Filled pips come first.
    expect(pips[0]).toHaveClass('bg-danger');
    expect(pips[4]).toHaveClass('bg-hair');
  });

  it('exposes the value and max on the meter', () => {
    renderPips(3, 4);
    const meter = screen.getByRole('meter', { name: 'Stress' });
    expect(meter).toHaveAttribute('aria-valuenow', '3');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '4');
  });

  it('shows no filled pips at 0 and all filled at the max', () => {
    const { unmount } = renderPips(0, 4);
    expect(screen.getByRole('meter').querySelectorAll('.bg-danger')).toHaveLength(0);
    unmount();
    renderPips(4, 4);
    expect(screen.getByRole('meter').querySelectorAll('.bg-danger')).toHaveLength(4);
  });

  it('underlines the name and wraps everything in a hoverable group only with a tooltip', () => {
    const { unmount } = renderPips(1, 4);
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByText('Stress')).not.toHaveClass('underline');
    unmount();
    renderPips(1, 4, 'Max stress = 3 + ⌈Mental ÷ 5⌉');
    expect(screen.getByRole('group', { name: 'Stress' })).toContainElement(
      screen.getByRole('meter', { name: 'Stress' }),
    );
    expect(screen.getByText('Stress')).toHaveClass('underline');
  });
});
