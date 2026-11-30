// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { MoveFooter, MovePopover } from './MovePopover';

function Harness({ error, onConfirm }: { error: string | null; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <MovePopover
      open={open}
      onOpenChange={setOpen}
      title="Move Rope"
      trigger={<button type="button">Open</button>}
    >
      <MoveFooter
        error={error}
        label="Move 2"
        onConfirm={() => {
          onConfirm();
          setOpen(false);
        }}
      />
    </MovePopover>
  );
}

describe('MovePopover', () => {
  it('opens from its trigger as a panel named by its title', async () => {
    render(<Harness error={null} onConfirm={vi.fn()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move Rope' });
    expect(dialog).toHaveTextContent('Move Rope');
  });

  it('confirms when the move is allowed', async () => {
    const onConfirm = vi.fn();
    render(<Harness error={null} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move Rope' });
    expect(within(dialog).queryByRole('alert')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Move 2' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows why a move is not allowed and disables the confirm button', async () => {
    const onConfirm = vi.fn();
    render(<Harness error="Too heavy." onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move Rope' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Too heavy.');
    const confirm = within(dialog).getByRole('button', { name: 'Move 2' });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
