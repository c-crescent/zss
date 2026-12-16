import { WIN_DAY } from '@/content';
import { getClock, hasWon, TIME_SLOTS, type TimeSlot } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_LABEL } from '../labels';
import { Tip } from './Tip';

// Full class names so Tailwind can find them when scanning the source.
const SLOT_BG: Record<TimeSlot, string> = {
  morning: 'bg-slot-morning',
  afternoon: 'bg-slot-afternoon',
  evening: 'bg-slot-evening',
  night: 'bg-slot-night',
};

/** The current day and time slot on a slanted caption, with the day's four slots ticking along its foot, and a stamp on its corner once the run is won. */
export function TimeCounter() {
  const turnsElapsed = useGameStore((s) => s.game.turnsElapsed);
  const won = useGameStore((s) => hasWon(s.game));
  const { day, week, slot, slotIndex } = getClock(turnsElapsed);

  return (
    <div
      className="relative shrink-0 -rotate-1 px-3 pt-1.5 pb-1.5 whitespace-nowrap caption sm:px-3.5"
      role="group"
      aria-label="Game time"
      title={`Week ${week}`}
    >
      <div className="flex items-baseline gap-2 font-display text-[1.4rem] leading-none sm:text-[1.7rem]">
        <span>
          Day <span data-testid="day">{day}</span>
        </span>
        <span className="font-sans text-base font-bold" data-testid="time-slot">
          {SLOT_LABEL[slot]}
        </span>
      </div>
      <ol className="mt-1 flex gap-0.75 bg-accent-ink p-0.5" aria-label="Time of day">
        {TIME_SLOTS.map((s, i) => (
          <li
            key={s}
            title={SLOT_LABEL[s]}
            aria-current={i === slotIndex ? 'step' : undefined}
            className={`h-1 flex-1 ${
              i === slotIndex ? SLOT_BG[s] : i < slotIndex ? 'bg-faint' : 'bg-raised'
            }`}
          >
            <span className="sr-only">{SLOT_LABEL[s]}</span>
          </li>
        ))}
      </ol>
      {won && (
        // On the corner, so it takes no room in a phone's full header.
        <Tip content={`This run was won on day ${WIN_DAY}.`}>
          <span className="absolute -top-1.5 -right-2.5 rotate-6 cursor-help bg-blood px-1.5 py-0.5 font-display text-xs leading-none text-ink">
            Won
          </span>
        </Tip>
      )}
    </div>
  );
}
