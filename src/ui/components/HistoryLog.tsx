import { useState } from 'react';
import { getClock, LOG_LIMIT, type LogEntry } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_EMOJI, SLOT_LABEL } from '../labels';
import { PopupPanel } from './PopupPanel';
import { Tip } from './Tip';

// Full class names so Tailwind can find them.
const TONE: Record<LogEntry['tone'], string> = {
  info: 'text-muted',
  success: 'text-success',
  warn: 'text-warn',
  danger: 'text-danger',
};

/** "D3 🌇": when an event happened (the slot's name is there for screen readers). */
function Stamp({ turn, className }: { turn: number; className: string }) {
  const { day, slot } = getClock(turn);
  return (
    <span className={`text-faint tabular-nums ${className}`} title={SLOT_LABEL[slot]}>
      D{day} <span aria-hidden>{SLOT_EMOJI[slot]}</span>
      <span className="sr-only">{SLOT_LABEL[slot]}</span>
    </span>
  );
}

/**
 * The header's event log: the latest event is always shown; the log icon
 * opens the full history (the last LOG_LIMIT events), newest first.
 */
export function HistoryLog() {
  const log = useGameStore((s) => s.game.log);
  const [open, setOpen] = useState(false);
  const latest = log.at(-1);

  return (
    <div className="flex min-w-0 items-center gap-2 max-sm:flex-1">
      <Tip content="History: every recent event">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open history"
          className="shrink-0 rounded p-1.5 text-muted hover:bg-raised hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            {/* A scroll of lines: the log. */}
            <path
              d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </Tip>
      <p
        className={`max-w-md min-w-0 truncate text-sm ${latest ? TONE[latest.tone] : 'text-faint'}`}
        data-testid="latest-event"
        title={latest?.message}
      >
        {latest ? (
          <>
            <Stamp turn={latest.turn} className="mr-1.5" />
            {latest.message}
          </>
        ) : (
          'Nothing has happened yet.'
        )}
      </p>

      <PopupPanel
        open={open}
        onOpenChange={setOpen}
        title="History"
        subtitle={`The last ${LOG_LIMIT} events, newest first.`}
      >
        {log.length === 0 ? (
          <p className="text-sm text-faint">Nothing has happened yet.</p>
        ) : (
          <ol className="space-y-1 text-sm" aria-label="All events">
            {[...log].reverse().map((e, i) => (
              <li key={`${e.turn}-${log.length - i}`} className={TONE[e.tone]}>
                <Stamp turn={e.turn} className="mr-2" />
                {e.message}
              </li>
            ))}
          </ol>
        )}
      </PopupPanel>
    </div>
  );
}
