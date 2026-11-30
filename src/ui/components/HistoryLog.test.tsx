// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { newGame, type LogEntry } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { HistoryLog } from './HistoryLog';

const entry = (turn: number, message: string): LogEntry => ({ turn, message, tone: 'info' });

function renderWith(log: LogEntry[]) {
  useGameStore.setState({ game: { ...newGame('HISTORY'), log } });
  render(
    <Tooltip.Provider>
      <HistoryLog />
    </Tooltip.Provider>,
  );
}

describe('History log', () => {
  it('shows only the latest event, with when it happened', () => {
    renderWith([entry(0, 'First thing.'), entry(6, 'Latest thing.')]);
    const latest = screen.getByTestId('latest-event');
    expect(latest).toHaveTextContent('D2 🌇');
    expect(latest).toHaveTextContent('Latest thing.');
    expect(screen.queryByText('First thing.')).not.toBeInTheDocument();
  });

  it('opens every event, newest first, from the log icon', () => {
    renderWith([entry(0, 'First thing.'), entry(1, 'Second thing.'), entry(2, 'Third thing.')]);
    fireEvent.click(screen.getByRole('button', { name: 'Open history' }));
    const panel = screen.getByRole('dialog', { name: 'History' });
    const items = within(panel).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'D1 🌇EveningThird thing.',
      'D1 ⛅AfternoonSecond thing.',
      'D1 ☀️MorningFirst thing.',
    ]);
  });

  it('says when nothing has happened yet', () => {
    renderWith([]);
    expect(screen.getByTestId('latest-event')).toHaveTextContent('Nothing has happened yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Open history' }));
    expect(screen.getByRole('dialog', { name: 'History' })).toHaveTextContent(
      'Nothing has happened yet.',
    );
  });
});
