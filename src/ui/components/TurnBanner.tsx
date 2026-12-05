import { useEffect, useRef, useState } from 'react';
import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_EMOJI, SLOT_LABEL } from '../labels';

const SHOW_MS = 3000;

/**
 * A banner that drops in from the top when a turn ends and leaves after three
 * seconds, so ending a turn feels like something happened. It only reacts to
 * the clock moving forward by one turn, so loading a save or starting a new
 * game doesn't trigger it.
 */
export function TurnBanner() {
  const turnsElapsed = useGameStore((s) => s.game.turnsElapsed);
  const previous = useRef(turnsElapsed);
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    const advanced = turnsElapsed === previous.current + 1;
    previous.current = turnsElapsed;
    if (!advanced) return;
    setShown(turnsElapsed);
    const timer = setTimeout(() => setShown(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [turnsElapsed]);

  if (shown === null) return null;
  const { day, slot } = getClock(shown);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-2">
      <div
        role="status"
        key={shown}
        className="turn-banner mt-2 rounded-lg border border-line bg-raised px-5 py-2 text-sm font-semibold shadow-xl"
      >
        Turn ended · Day {day} · {SLOT_EMOJI[slot]} {SLOT_LABEL[slot]}
      </div>
    </div>
  );
}
