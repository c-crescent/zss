// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen } from '@testing-library/react';
import { newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { WeatherBadge } from './WeatherBadge';

const show = (game: GameState) => {
  useGameStore.setState({ game });
  render(
    <Tooltip.Provider>
      <WeatherBadge />
    </Tooltip.Provider>,
  );
};

describe('WeatherBadge', () => {
  it('shows nothing in clear weather', () => {
    show(newGame('BADGE'));
    expect(screen.queryByTestId('weather')).toBeNull();
  });

  it('shows the weather now and how long it has left', () => {
    const g = newGame('BADGE');
    show({
      ...g,
      turnsElapsed: 2,
      weather: {
        current: { kind: 'rain', startedAtTurn: 1, endsAtTurn: 5 },
        lastKind: null,
        lastEndedAtTurn: null,
      },
    });
    expect(screen.getByTestId('weather')).toHaveTextContent('Rain');
    expect(screen.getByTestId('weather')).toHaveTextContent('18 hours left');
    // On a phone: just the turns left and an hourglass (18 hours = 3 turns), so it stays tiny.
    expect(screen.getByTestId('weather')).toHaveClass('whitespace-nowrap');
    const turns = screen.getByTestId('weather-turns');
    expect(turns).toHaveTextContent('3 ⏳');
    expect(turns).toHaveAttribute('aria-label', '18 hours left');
    expect(turns).toHaveClass('sm:hidden');
    expect(screen.getByText('· 18 hours left')).toHaveClass('max-sm:hidden');
  });

  it('shows heat the same way: named just "Heat", with the turns and an hourglass on a phone', () => {
    const g = newGame('BADGE-HEAT');
    show({
      ...g,
      turnsElapsed: 2,
      weather: {
        current: { kind: 'heatWave', startedAtTurn: 1, endsAtTurn: 4 },
        lastKind: null,
        lastEndedAtTurn: null,
      },
    });
    const badge = screen.getByTestId('weather');
    expect(badge).toHaveTextContent('Heat');
    expect(badge).not.toHaveTextContent('Heat wave');
    expect(screen.getByTestId('weather-turns')).toHaveTextContent('2 ⏳');
  });
});
