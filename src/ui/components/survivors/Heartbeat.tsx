import { useMemo, type CSSProperties } from 'react';
import type { Human } from '@/sim';
import { heartRate, heartTrace, type HeartState } from '../../heartbeat';
import { Icon } from '../../art/Icon';

// Full class names so Tailwind can find them.
const TONE: Record<HeartState, string> = {
  fighting: 'text-danger',
  infected: 'text-infection',
  resting: 'text-ink',
  steady: 'text-ink',
};

/**
 * A survivor's heartbeat running past, at the pace of the state they're in.
 * `large` draws it across their portrait, with a pulsing heart and the rate.
 */
export function Heartbeat({
  human,
  state,
  large = false,
}: {
  human: Human;
  state: HeartState;
  large?: boolean;
}) {
  const bpm = heartRate(human, { fighting: state === 'fighting', resting: state === 'resting' });
  const { path, span } = useMemo(() => heartTrace(bpm, !!human.infection), [bpm, human.infection]);
  const style: Record<`--${string}`, string | number> = {
    '--beat-span': span,
    '--beat-loop': `${(span / 62).toFixed(2)}s`,
    '--beat': `${(60 / bpm).toFixed(2)}s`,
  };
  return (
    <>
      <span
        aria-hidden
        className={`ecg ${TONE[state]} ${large ? 'is-large' : 'h-6'}`}
        style={style as CSSProperties}
      >
        <svg viewBox="0 0 1200 100" preserveAspectRatio="none">
          {large && <path className="ecg-shade" d={path} />}
          <path d={path} />
        </svg>
      </span>
      {large && (
        <span
          className={`absolute bottom-3 left-3.5 z-2 flex items-center gap-1.5 bg-surface px-2.5 pt-0.5 pb-1 font-display text-lg ${TONE[state]}`}
          style={style as CSSProperties}
        >
          <span className="thump flex">
            <Icon name="heart" />
          </span>
          {bpm}
          <span className="sr-only">beats a minute</span>
        </span>
      )}
    </>
  );
}
