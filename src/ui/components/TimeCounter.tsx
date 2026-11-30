import { getClock, TIME_SLOTS, type TimeSlot } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_EMOJI, SLOT_LABEL } from '../labels';

// Full class names so Tailwind can find them when scanning the source.
const SLOT_BG: Record<TimeSlot, string> = {
  morning: 'bg-slot-morning',
  afternoon: 'bg-slot-afternoon',
  evening: 'bg-slot-evening',
  night: 'bg-slot-night',
};

const SLOT_TEXT: Record<TimeSlot, string> = {
  morning: 'text-slot-morning',
  afternoon: 'text-slot-afternoon',
  evening: 'text-slot-evening',
  night: 'text-slot-night',
};

/** Shows the current day and time slot, plus progress through the day. */
export function TimeCounter() {
  const turnsElapsed = useGameStore((s) => s.game.turnsElapsed);
  const { day, slot, slotIndex } = getClock(turnsElapsed);

  return (
    <div className="flex shrink-0 items-center gap-4" role="group" aria-label="Game time">
      <div className="flex items-baseline gap-2">
        <span className="text-xs tracking-widest text-muted uppercase">Day</span>
        <span className="text-2xl font-semibold tabular-nums" data-testid="day">
          {day}
        </span>
      </div>

      <div className="h-8 w-px bg-line" aria-hidden />

      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5">
          <span className={`text-sm font-medium ${SLOT_TEXT[slot]}`} data-testid="time-slot">
            {SLOT_LABEL[slot]}
          </span>
          <span className="text-sm leading-none" aria-hidden data-testid="time-slot-emoji">
            {SLOT_EMOJI[slot]}
          </span>
        </span>
        <ol className="flex gap-1" aria-label="Time of day">
          {TIME_SLOTS.map((s, i) => (
            <li
              key={s}
              title={SLOT_LABEL[s]}
              aria-current={i === slotIndex ? 'step' : undefined}
              className={`h-1.5 w-6 rounded-full transition-colors ${
                i === slotIndex ? SLOT_BG[s] : i < slotIndex ? 'bg-faint' : 'bg-raised'
              }`}
            >
              <span className="sr-only">{SLOT_LABEL[s]}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
