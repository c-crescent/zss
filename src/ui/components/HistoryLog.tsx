import { Fragment, useState } from 'react';
import { getClock, LOG_LIMIT, type LogEntry } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../art/Icon';
import { GravesScene } from '../art/scenes';
import { SLOT_LABEL } from '../labels';
import { PopupPanel } from './PopupPanel';
import { Tip } from './Tip';

// Full class names so Tailwind can find them.
const TONE: Record<LogEntry['tone'], string> = {
  info: 'text-ink',
  success: 'text-success',
  warn: 'text-warn',
  danger: 'text-danger',
};

/** The log newest first, split into days. */
function byDay(log: readonly LogEntry[]): { day: number; entries: LogEntry[] }[] {
  const days: { day: number; entries: LogEntry[] }[] = [];
  for (const e of [...log].reverse()) {
    const { day } = getClock(e.turn);
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(e);
    else days.push({ day, entries: [e] });
  }
  return days;
}

/**
 * The header's event log: the latest event where there's room for it, and a
 * button that opens the full history (the last LOG_LIMIT events), newest
 * first. Each day's heading stays at the top while its events scroll by.
 */
export function HistoryLog() {
  const log = useGameStore((s) => s.game.log);
  const fallen = useGameStore((s) => s.game.fallen.length);
  const [open, setOpen] = useState(false);
  const latest = log.at(-1);

  return (
    <div className="flex min-w-0 items-center gap-1 lg:flex-1">
      <Tip content="History: every recent event">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open history"
          className="grid h-11 w-9 shrink-0 place-items-center text-muted hover:text-ink sm:w-11"
        >
          <Icon name="log" className="h-6 w-6" />
        </button>
      </Tip>
      <p
        className={`min-w-0 truncate text-base max-xl:hidden ${latest ? TONE[latest.tone] : 'text-faint'}`}
        data-testid="latest-event"
        title={latest?.message}
      >
        {latest ? latest.message : 'Nothing has happened yet.'}
      </p>

      <PopupPanel
        open={open}
        onOpenChange={setOpen}
        art={<GravesScene count={fallen} />}
        title="History"
        subtitle={`The last ${LOG_LIMIT} events, newest first`}
        tall
      >
        {log.length === 0 ? (
          <p className="py-3 text-faint">Nothing has happened yet.</p>
        ) : (
          <ol aria-label="All events">
            {byDay(log).map(({ day, entries }) => (
              <Fragment key={day}>
                <li className="sticky top-(--stick) z-5 bg-surface py-1.5">
                  <h3 className="inline-block px-3 pt-0.5 pb-1 text-lg caption">Day {day}</h3>
                </li>
                {entries.map((e, i) => (
                  <li
                    key={`${e.turn}-${entries.length - i}`}
                    className="grid grid-cols-[3.4rem_minmax(0,1fr)] items-baseline gap-x-2 border-t border-hair py-2 text-base"
                  >
                    <span className="text-sm text-muted">{SLOT_LABEL[getClock(e.turn).slot]}</span>
                    <span className={TONE[e.tone]}>{e.message}</span>
                  </li>
                ))}
              </Fragment>
            ))}
          </ol>
        )}
      </PopupPanel>
    </div>
  );
}
