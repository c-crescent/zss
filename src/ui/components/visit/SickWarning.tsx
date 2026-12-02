import { infectionStage, type Human } from '@/sim';

/**
 * A small warning on a group member who is Feverish or worse, so the drop in
 * the group's fight score is no surprise. Nothing for anyone else.
 */
export function SickWarning({ human, now }: { human: Human; now: number }) {
  const stage = infectionStage(human, now);
  if (stage !== 'feverish' && stage !== 'critical') return null;
  const name = human.info.firstName;
  return (
    <p className="mt-1 text-xs text-warn" role="status">
      {stage === 'feverish'
        ? `${name} has a fever: fights at three quarters strength.`
        : `${name} is critical: can’t fight, and will turn soon.`}
    </p>
  );
}
