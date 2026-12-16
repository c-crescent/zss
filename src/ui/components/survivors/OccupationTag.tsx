import { ATTRIBUTE_IDS, ATTRIBUTES, OCCUPATIONS, type OccupationId } from '@/content';
import { signed } from '../../format';
import { Tip } from '../Tip';

/** Occupation name, with its starting attribute changes on hover. */
export function OccupationTag({ occupation }: { occupation: OccupationId }) {
  const def = OCCUPATIONS[occupation];
  const changes: Partial<Record<string, number>> = def.attributes;
  return (
    <Tip
      content={
        <>
          <p className="mb-1 text-muted">Starting attributes</p>
          <ul>
            {ATTRIBUTE_IDS.filter((a) => changes[a]).map((a) => (
              <li key={a} className="flex justify-between gap-4">
                <span>{ATTRIBUTES[a].name}</span>
                <span
                  className={`tabular-nums ${(changes[a] ?? 0) < 0 ? 'text-danger' : 'text-success'}`}
                >
                  {signed(changes[a] ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <span tabIndex={0} className="cursor-help underline decoration-dotted underline-offset-3">
        {def.name}
      </span>
    </Tip>
  );
}
