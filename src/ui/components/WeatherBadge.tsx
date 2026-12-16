import { WEATHER } from '@/content';
import { weatherNow, weatherTurnsLeft } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../art/Icon';
import { duration } from '../format';
import { WEATHER_ICON } from '../labels';
import { Tip } from './Tip';

/**
 * Beside the clock: the weather happening now (its icon, name and how long
 * it has left), with what it does on hover. Nothing in clear weather. On a
 * phone the time left is just the number of turns.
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
        // (The narrowest phones have no room beside the clock: there it goes beside the game's name.)
        className="inline-flex min-w-0 cursor-help items-center gap-1.5 py-2 text-base whitespace-nowrap text-warn max-[350px]:absolute max-[350px]:-top-0.5 max-[350px]:left-3"
        data-testid="weather"
      >
        <Icon name={WEATHER_ICON[weather.kind]} />
        <span className="font-bold max-[420px]:sr-only">{def.name}</span>
        {/* On a phone just the turns left, so a spell can't
            push the game menu off screen; the words where there's room. */}
        <span
          role="img"
          aria-label={`${left} left`}
          className="text-muted min-[820px]:hidden"
          data-testid="weather-turns"
        >
          {turns}
        </span>
        <span className="text-muted max-[819px]:hidden">{left} left</span>
      </span>
    </Tip>
  );
}
