import { traitDef, type TraitId, type TraitKind } from '@/content';
import { traitEffects } from '../../traitText';
import { Tip } from '../Tip';

/** A boon reads as good news, a flaw as a cost, a mixed trait as a trade-off. */
const KIND_STYLE: Record<TraitKind, string> = {
  boon: 'border-success text-success',
  flaw: 'border-danger text-danger',
  mixed: 'border-warn text-warn',
};

const KIND_LABEL: Record<TraitKind, string> = {
  boon: 'Boon',
  flaw: 'Flaw',
  mixed: 'Boon and flaw',
};

/** A survivor's innate traits as chips; a tip says what each one does, with its numbers. */
export function TraitTags({ traits }: { traits: readonly TraitId[] }) {
  if (traits.length === 0) return null;
  return (
    <ul aria-label="Traits" className="flex flex-wrap gap-1.5">
      {traits.map((id) => {
        const def = traitDef(id);
        return (
          <li key={id}>
            <Tip
              content={
                <>
                  <p className="mb-1 text-muted">{KIND_LABEL[def.kind]}</p>
                  <p>{def.description}</p>
                  <ul className="mt-1.5 font-semibold">
                    {traitEffects(id).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </>
              }
            >
              <span
                tabIndex={0}
                className={`tap-more tag cursor-help border-l-4 text-sm ${KIND_STYLE[def.kind]}`}
              >
                {def.name}
              </span>
            </Tip>
          </li>
        );
      })}
    </ul>
  );
}
