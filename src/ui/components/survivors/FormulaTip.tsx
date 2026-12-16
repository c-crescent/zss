import type { Worked } from '@/sim';
import { whole } from '../../format';

/** Tooltip body explaining how a maximum is worked out, with real numbers. */
export function FormulaTip({
  label,
  worked,
  recovery,
}: {
  label: string;
  worked: Worked;
  /** How the stat is recovered, shown under the formula (needs only). */
  recovery?: string;
}) {
  const unit = worked.unit ? ` ${worked.unit}` : '';
  const trivial = worked.working === String(worked.result);
  return (
    <div className="space-y-0.5">
      <p className="font-extrabold">Max {label.toLowerCase()}</p>
      <p className="text-muted">= {worked.formula}</p>
      <p className="tabular-nums">
        = {trivial ? '' : `${worked.working} = `}
        <span className="font-extrabold text-warn">
          {whole(worked.result)}
          {unit}
        </span>
      </p>
      {recovery && (
        <p className="max-w-64 pt-1 text-muted">
          <span className="font-extrabold text-ink">Recovers: </span>
          {recovery}
        </p>
      )}
    </div>
  );
}
