// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { StatName, StatTip } from './StatTip';

const renderTip = (tip?: string) =>
  render(
    <Tooltip.Provider>
      <StatTip label="Thirst" tip={tip} className="extra">
        <span>inside</span>
      </StatTip>
    </Tooltip.Provider>,
  );

describe('StatTip', () => {
  it('without a tooltip, is a plain wrapper that keeps its class', () => {
    renderTip();
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByText('inside').parentElement).toHaveClass('extra');
  });

  it('with a tooltip, is a focusable group around the whole stat that shows it', async () => {
    renderTip('Max thirst = 100 − Strength');
    const group = screen.getByRole('group', { name: 'Thirst' });
    expect(group).toHaveAttribute('tabindex', '0');
    expect(group).toHaveClass('cursor-help', 'extra');
    expect(group).toContainElement(screen.getByText('inside'));
    fireEvent.focus(group);
    expect((await screen.findAllByText('Max thirst = 100 − Strength')).length).toBeGreaterThan(0);
  });
});

describe('StatName', () => {
  it('has a dotted underline only when there is a tooltip', () => {
    const { rerender } = render(<StatName icon="heart" label="Health" hasTip />);
    expect(screen.getByText('Health')).toHaveClass('underline', 'decoration-dotted');
    rerender(<StatName icon="heart" label="Health" hasTip={false} />);
    expect(screen.getByText('Health')).not.toHaveClass('underline');
  });
});
