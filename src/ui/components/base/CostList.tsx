import { ITEMS, type ConstructionMaterial } from '@/content';
import { Icon } from '../../art/Icon';
import { MATERIAL_ICON } from '../../labels';
import { Tip } from '../Tip';

/**
 * What something costs in materials, an icon and a number each. With `have`,
 * whatever there isn't enough of is red and says how much there is.
 */
export function CostList({
  cost,
  have,
  label,
}: {
  cost: Partial<Record<ConstructionMaterial, number>>;
  have?: Record<ConstructionMaterial, number>;
  label: string;
}) {
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1" aria-label={label}>
      {(Object.entries(cost) as [ConstructionMaterial, number][]).map(([m, n]) => {
        const short = have !== undefined && have[m] < n;
        return (
          <Tip key={m} content={ITEMS[m].name}>
            <li
              className={`flex cursor-help items-center gap-1 font-extrabold tabular-nums ${short ? 'text-danger' : 'text-ink'}`}
            >
              <Icon name={MATERIAL_ICON[m]} className="h-5 w-5" />
              <span className="sr-only">{ITEMS[m].name}</span> {n}
              {short && <span className="text-sm font-semibold"> (have {have[m]})</span>}
            </li>
          </Tip>
        );
      })}
    </ul>
  );
}
