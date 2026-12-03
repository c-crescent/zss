import { HORDE_TRAITS, type HordeTraitId } from '@/content';
import { Tip } from '../Tip';

/**
 * What sets a horde apart (HORDE_TRAITS): one small chip per trait, with what
 * it does on hover. `where` picks the wording for a horde at a location or one
 * attacking the base. Nothing is drawn for a horde with none.
 */
export function HordeTraitChips({
  traits,
  where = 'visit',
}: {
  traits: readonly HordeTraitId[] | undefined;
  where?: 'visit' | 'base';
}) {
  if (!traits || traits.length === 0) return null;
  return (
    <ul aria-label="Horde traits" className="inline-flex flex-wrap gap-1 align-middle">
      {traits.map((t) => {
        const def = HORDE_TRAITS[t];
        return (
          <li key={t}>
            <Tip
              content={
                <p>
                  <span className="font-medium">{def.name}.</span>{' '}
                  {where === 'base' ? def.base : def.visit}
                </p>
              }
            >
              <span
                tabIndex={0}
                className="cursor-help rounded border border-infection/50 bg-infection/10 px-1 text-xs text-infection"
              >
                {def.emoji} {def.name}
              </span>
            </Tip>
          </li>
        );
      })}
    </ul>
  );
}
