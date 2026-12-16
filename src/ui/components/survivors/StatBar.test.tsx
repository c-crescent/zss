// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { StatBar } from './StatBar';

const renderBar = (props: Omit<ComponentProps<typeof StatBar>, 'icon'>) =>
  render(
    <Tooltip.Provider>
      <StatBar icon="heart" {...props} />
    </Tooltip.Provider>,
  );
const meter = (label = 'Health') => screen.getByRole('meter', { name: label });
const fill = (label = 'Health') => meter(label).firstElementChild as HTMLElement;

describe('StatBar', () => {
  it('shows value/max and exposes them on the meter', () => {
    renderBar({ label: 'Health', value: 42, max: 80 });
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('/80')).toBeInTheDocument();
    expect(meter()).toHaveAttribute('aria-valuenow', '42');
    expect(meter()).toHaveAttribute('aria-valuemin', '0');
    expect(meter()).toHaveAttribute('aria-valuemax', '80');
    expect(fill()).toHaveStyle({ width: '52.5%' });
  });

  it.each([
    [100, 'ok', 'bg-accent'],
    [51, 'ok', 'bg-accent'],
    [50, 'warn', 'bg-warn'],
    [21, 'warn', 'bg-warn'],
    [20, 'danger', 'bg-danger'],
    [0, 'danger', 'bg-danger'],
  ])('a counting-down bar at %i/100 is %s', (value, tone, cls) => {
    renderBar({ label: 'Health', value, max: 100 });
    expect(meter()).toHaveAttribute('data-tone', tone);
    expect(fill()).toHaveClass(cls);
  });

  it.each([
    [5, 'ok'],
    [7.9, 'ok'],
    [8, 'warn'],
    [10, 'warn'],
    [10.5, 'danger'],
  ])('a load bar at %s of 10 kg is %s', (value, tone) => {
    renderBar({ label: 'Encumbrance', value, max: 10, fillMeansBad: true });
    expect(meter('Encumbrance')).toHaveAttribute('data-tone', tone);
  });

  it('never overfills the bar, even when over capacity', () => {
    renderBar({ label: 'Encumbrance', value: 15, max: 10, fillMeansBad: true });
    expect(fill('Encumbrance')).toHaveStyle({ width: '100%' });
  });

  it('shows an empty bar when the max is 0', () => {
    renderBar({ label: 'Health', value: 0, max: 0 });
    expect(fill()).toHaveStyle({ width: '0%' });
  });

  it('formats the numbers with the given formatter, and names the unit once', () => {
    renderBar({
      label: 'Encumbrance',
      value: 2.5,
      max: 12,
      format: (n) => n.toFixed(1),
      unit: 'kg',
    });
    expect(screen.getByText('2.5')).toBeInTheDocument();
    expect(screen.getByText('/12.0 kg')).toBeInTheDocument();
  });

  it('only becomes a hoverable group when it has a tooltip', async () => {
    const { unmount } = renderBar({ label: 'Health', value: 5, max: 10 });
    expect(screen.queryByRole('group')).toBeNull();
    unmount();
    renderBar({ label: 'Health', value: 5, max: 10, tip: 'Max health = 50 + 2 × Strength' });
    const group = screen.getByRole('group', { name: 'Health' });
    expect(group).toContainElement(meter());
    fireEvent.focus(group);
    expect((await screen.findAllByText('Max health = 50 + 2 × Strength')).length).toBeGreaterThan(
      0,
    );
  });
});
