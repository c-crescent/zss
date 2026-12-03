// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import { useGameStore } from '@/store/gameStore';
import { SaveNotice } from './SaveNotice';

describe('SaveNotice', () => {
  afterEach(() => useGameStore.setState({ saveNotice: null }));

  it('shows nothing normally', () => {
    render(<SaveNotice />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says a backup was loaded, and can be dismissed', () => {
    useGameStore.setState({ saveNotice: 'backup' });
    render(<SaveNotice />);
    expect(screen.getByRole('alert')).toHaveTextContent(/earlier backup was loaded/);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says a new game was started, and offers the kept save', () => {
    useGameStore.setState({ saveNotice: 'unreadable' });
    render(<SaveNotice />);
    expect(screen.getByRole('alert')).toHaveTextContent(/new game was started/);
    expect(screen.getByRole('button', { name: 'Download it' })).toBeInTheDocument();
  });
});
