import { useEffect, useRef, useState } from 'react';
import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_LABEL } from '../labels';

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
    <div className="pointer-events-none fixed inset-x-0 top-0 z-60 flex justify-center px-2">
      <div
        role="status"
        key={shown}
        className="turn-banner mt-3 px-6 pt-2 pb-2.5 font-display text-2xl caption shadow-xl"
      >
        Turn ended · Day {day} {SLOT_LABEL[slot]}
      </div>
    </div>
  );
}
