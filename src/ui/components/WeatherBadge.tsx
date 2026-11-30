import { WEATHER } from '@/content';
import { weatherNow, weatherTurnsLeft } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../format';
import { Tip } from './Tip';

/**
 * Beside the clock: the weather happening now (its emoji, name and how long
 * it has left), with what it does on hover. Nothing in clear weather. On a
 * phone the time left is just the turns and an hourglass ("2 ⏳").
 */
export function WeatherBadge() {
  const game = useGameStore((s) => s.game);
  const weather = weatherNow(game);
  if (!weather) return null;
  const def = WEATHER[weather.kind];
  const turns = weatherTurnsLeft(game);
  const left = duration(turns);

  return (
    <Tip content={def.description}>
      <span
        tabIndex={0}
        className="inline-flex min-w-0 cursor-help items-center gap-1 rounded-full border border-warn/50 bg-warn/10 px-2 py-0.5 text-sm whitespace-nowrap text-warn sm:gap-1.5 sm:px-2.5 sm:py-1"
        data-testid="weather"
      >
        <span aria-hidden>{def.emoji}</span>
        <span className="font-medium">{def.name}</span>
        {/* On a phone just the turns left and an hourglass ("2 ⏳"), so a spell can't
            push the game menu off screen; the words from `sm` up. */}
        <span
          role="img"
          aria-label={`${left} left`}
          className="text-xs opacity-80 sm:hidden"
          data-testid="weather-turns"
        >
          {turns} ⏳
        </span>
        <span className="truncate text-xs opacity-80 max-sm:hidden">· {left} left</span>
      </span>
    </Tip>
  );
}
