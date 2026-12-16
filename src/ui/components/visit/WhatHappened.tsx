import type { GameState, LocationId, LogEntry } from '@/sim';
import { Icon, type IconName } from '../../art/Icon';
import { SheetSection } from '../PopupPanel';

const SHOWN = 8;

// Full class names so Tailwind can find them.
const TONE: Record<LogEntry['tone'], { text: string; icon: IconName }> = {
  info: { text: 'text-ink', icon: 'info' },
  success: { text: 'text-success', icon: 'ok' },
  warn: { text: 'text-warn', icon: 'warn' },
  danger: { text: 'text-danger', icon: 'skull' },
};

/** The last few events at a location, newest first. Nothing until something has happened there. */
export function WhatHappened({ game, locationId }: { game: GameState; locationId: LocationId }) {
  const events = game.log
    .filter((e) => e.locationId === locationId)
    .slice(-SHOWN)
    .reverse();
  if (events.length === 0) return null;
  return (
    <SheetSection title="What happened here">
      <ul>
        {events.map((e, i) => (
          <li
            key={`${e.turn}-${events.length - i}`}
            className={`flex gap-2.5 border-t border-hair py-1.5 ${TONE[e.tone].text}`}
          >
            <Icon name={TONE[e.tone].icon} className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <span>{e.message}</span>
          </li>
        ))}
      </ul>
    </SheetSection>
  );
}
