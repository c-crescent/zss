import type { Human } from '@/sim';
import { infectionSummary } from '../../infectionText';
import { Tip } from '../Tip';

// Full class names so Tailwind can find them. Bitten and Feverish read as a warning,
// Critical as danger; the bar itself stays green throughout.
const CHIP_TONE = {
  bitten: 'text-warn',
  feverish: 'text-warn',
  critical: 'text-danger',
} as const;

/**
 * The infection bar: sickly green, empty at the bite and full at turning (it
 * counts up like stress and trauma), with ticks at the stage boundaries (a third
 * and two thirds). Paused by Antibiotics it is striped and says "paused". It
 * never changes colour: the stage chip and the time left carry the urgency.
 * Shows nothing for a survivor who isn't infected.
 */
export function InfectionBar({
  human,
  now,
  tip = true,
  heading = true,
}: {
  human: Human;
  now: number;
  /** A hover tooltip with the working. Off inside a button (a card), where the title is used. */
  tip?: boolean;
  /** The small "Infection" label. Off where a section heading already says it. */
  heading?: boolean;
}) {
  const s = infectionSummary(human, now);
  if (!s) return null;

  const body = (
    <div tabIndex={tip ? 0 : undefined} className={tip ? 'cursor-help' : undefined}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        {heading ? (
          <span className="text-[10px] tracking-wide text-infection uppercase">Infection</span>
        ) : (
          <span />
        )}
        <InfectionChip human={human} now={now} />
      </div>
      <div
        role="progressbar"
        aria-label={s.label}
        aria-valuenow={Math.round(s.progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={s.label}
        data-paused={s.paused}
        title={tip ? undefined : s.working}
        className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-raised"
      >
        <div
          className={`h-full rounded-full bg-infection ${s.paused ? 'opacity-50' : ''}`}
          style={{
            width: `${s.progress * 100}%`,
            ...(s.paused
              ? {
                  backgroundImage:
                    'repeating-linear-gradient(135deg, transparent 0 3px, var(--color-raised) 3px 6px)',
                }
              : {}),
          }}
        />
        {/* The stage boundaries. */}
        <span aria-hidden className="absolute inset-y-0 left-1/3 w-px bg-ink/50" />
        <span aria-hidden className="absolute inset-y-0 left-2/3 w-px bg-ink/50" />
      </div>
    </div>
  );
  return tip ? <Tip content={s.working}>{body}</Tip> : body;
}

/** "Feverish · about 2 days left" (or "· paused"), in warning then danger text. */
export function InfectionChip({ human, now }: { human: Human; now: number }) {
  const s = infectionSummary(human, now);
  if (!s) return null;
  return (
    <span className={`font-medium ${CHIP_TONE[s.stage]}`} data-testid="infection-chip">
      {s.stageLabel}
      {s.paused && ' · paused'}
      <span className="font-normal opacity-80"> · {s.timeLeft}</span>
    </span>
  );
}
