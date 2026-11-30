import { WEATHER } from '@/content';
import { weatherNow, weatherTurnsLeft } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../format';
import { Tip } from './Tip';

/**
 * Beside the clock: the weather happening now (its emoji, name and how long
 * it has left), with what it does on hover. Nothing in clear weather.
 */
export function WeatherBadge() {
  const game = useGameStore((s) => s.game);
  const weather = weatherNow(game);
  if (!weather) return null;
  const def = WEATHER[weather.kind];

  return (
    <Tip content={def.description}>
      <span
        tabIndex={0}
        className="inline-flex cursor-help items-center gap-1.5 rounded-full border border-warn/50 bg-warn/10 px-2.5 py-1 text-sm text-warn"
        data-testid="weather"
      >
        <span aria-hidden>{def.emoji}</span>
        <span className="font-medium">{def.name}</span>
        <span className="text-xs opacity-80">· {duration(weatherTurnsLeft(game))} left</span>
      </span>
    </Tip>
  );
}
