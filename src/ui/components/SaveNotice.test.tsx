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
    expect(screen.getByRole('alert')).toHaveTextContent(
      /could not be read, so a new game was started/,
    );
    expect(screen.getByRole('button', { name: 'Download it' })).toBeInTheDocument();
  });

  it('says a save too old to carry over was kept, and offers it', () => {
    useGameStore.setState({ saveNotice: 'tooOld' });
    render(<SaveNotice />);
    expect(screen.getByRole('alert')).toHaveTextContent(/too old to carry over/);
    expect(screen.getByRole('alert')).toHaveTextContent(/The old save has been kept/);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/unreadable/);
    expect(screen.getByRole('button', { name: 'Download it' })).toBeInTheDocument();
  });

  it('says a run was carried over, with nothing to download', () => {
    useGameStore.setState({ saveNotice: 'upgraded' });
    render(<SaveNotice />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/carried over from an older version/);
    expect(alert).not.toHaveTextContent(/could not be read|has been kept/);
    expect(screen.queryByRole('button', { name: 'Download it' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
