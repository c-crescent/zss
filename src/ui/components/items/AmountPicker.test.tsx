// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { AmountPicker } from './AmountPicker';

/** A picker that keeps its own value, reporting every change to `spy`. */
function Harness({ max, start, spy }: { max: number; start: number; spy: (n: number) => void }) {
  const [value, setValue] = useState(start);
  return (
    <AmountPicker
      max={max}
      value={value}
      onChange={(n) => {
        spy(n);
        setValue(n);
      }}
    />
  );
}

const slider = () => screen.getByRole('slider', { name: 'Amount' });
const box = () => screen.getByRole('spinbutton', { name: 'Amount (number)' });

describe('AmountPicker', () => {
  it('shows the value in both the slider and the number box, out of the max', () => {
    render(<Harness max={8} start={4} spy={vi.fn()} />);
    expect(slider()).toHaveValue('4');
    expect(slider()).toHaveAttribute('min', '1');
    expect(slider()).toHaveAttribute('max', '8');
    expect(box()).toHaveValue(4);
    expect(screen.getByText('/ 8')).toBeInTheDocument();
  });

  it('moving the slider updates the number box', () => {
    const spy = vi.fn();
    render(<Harness max={8} start={4} spy={spy} />);
    fireEvent.change(slider(), { target: { value: '7' } });
    expect(spy).toHaveBeenLastCalledWith(7);
    expect(box()).toHaveValue(7);
  });

  it('keeps typed numbers between 1 and max, rounding to whole items', () => {
    const spy = vi.fn();
    render(<Harness max={8} start={4} spy={spy} />);
    fireEvent.change(box(), { target: { value: '50' } });
    expect(spy).toHaveBeenLastCalledWith(8);
    expect(slider()).toHaveValue('8');
    fireEvent.change(box(), { target: { value: '0' } });
    expect(spy).toHaveBeenLastCalledWith(1);
    fireEvent.change(box(), { target: { value: '-3' } });
    expect(spy).toHaveBeenLastCalledWith(1);
    fireEvent.change(box(), { target: { value: '2.6' } });
    expect(spy).toHaveBeenLastCalledWith(3);
    expect(slider()).toHaveValue('3');
  });

  it('ignores an emptied number box instead of jumping to 1', () => {
    const spy = vi.fn();
    render(<Harness max={8} start={4} spy={spy} />);
    fireEvent.change(box(), { target: { value: '' } });
    expect(spy).not.toHaveBeenCalled();
    expect(slider()).toHaveValue('4');
  });
});
