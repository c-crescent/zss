import { traitDef, type TraitId, type TraitKind } from '@/content';
import { Tip } from '../Tip';

/** A boon reads as good news, a flaw as a cost, a mixed trait as a trade-off. */
const KIND_STYLE: Record<TraitKind, string> = {
  boon: 'border-success/50 text-success',
  flaw: 'border-danger/50 text-danger',
  mixed: 'border-warn/50 text-warn',
};

const KIND_LABEL: Record<TraitKind, string> = {
  boon: 'Boon',
  flaw: 'Flaw',
  mixed: 'Boon and flaw',
};

/** A survivor's innate traits as small chips; hover for what each one does. */
export function TraitTags({ traits }: { traits: readonly TraitId[] }) {
  if (traits.length === 0) return null;
  return (
    <ul aria-label="Traits" className="flex flex-wrap gap-1">
      {traits.map((id) => {
        const def = traitDef(id);
        return (
          <li key={id}>
            <Tip
              content={
                <>
                  <p className="mb-1 text-muted">{KIND_LABEL[def.kind]}</p>
                  <p>{def.description}</p>
                </>
              }
            >
              <span
                tabIndex={0}
                className={`cursor-help rounded border px-1.5 text-xs ${KIND_STYLE[def.kind]}`}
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
