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
        lastEndedAtTurn: null,
      },
    });
    expect(screen.getByTestId('weather')).toHaveTextContent('Rain');
    expect(screen.getByTestId('weather')).toHaveTextContent('18 hours left');
  });
});
