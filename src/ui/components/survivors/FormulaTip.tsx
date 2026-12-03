import type { Worked } from '@/sim';
import { whole } from '../../format';

/** Tooltip body explaining how a maximum is worked out, with real numbers. */
export function FormulaTip({ label, worked }: { label: string; worked: Worked }) {
  const unit = worked.unit ? ` ${worked.unit}` : '';
  const trivial = worked.working === String(worked.result);
  return (
    <div className="space-y-0.5">
      <p className="font-medium">Max {label.toLowerCase()}</p>
      <p className="text-muted">= {worked.formula}</p>
      <p className="tabular-nums">
        = {trivial ? '' : `${worked.working} = `}
        <span className="font-semibold text-accent">
          {whole(worked.result)}
          {unit}
        </span>
      </p>
    </div>
  );
}
