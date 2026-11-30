import { CONSTRUCTION_MATERIALS, ITEMS } from '@/content';
import { materialBreakdown } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { MATERIAL_ICON } from '../../labels';
import { Tip } from '../Tip';

/**
 * The base's construction materials at a glance: an icon and a count for
 * each, counting storage and what survivors at the base carry (the same
 * total building uses). Hover for the split and what it's for.
 */
export function MaterialCounts() {
  const game = useGameStore((s) => s.game);
  const counts = materialBreakdown(game);

  return (
    <ul className="flex flex-wrap gap-2 text-xs" aria-label="Base materials">
      {CONSTRUCTION_MATERIALS.map((m) => {
        const { stored, carried, total } = counts[m];
        const { name, description } = ITEMS[m];
        return (
          <li key={m}>
            <Tip
              content={
                <div className="space-y-1">
                  <p className="font-medium">
                    {name}: {total}
                  </p>
                  <p className="text-muted tabular-nums">
                    {stored} in storage + {carried} carried by survivors at the base
                  </p>
                  <p className="text-muted">{description}</p>
                  <p className="text-muted">Used to build facilities.</p>
                </div>
              }
            >
              <span
                tabIndex={0}
                aria-label={`${name}: ${total}`}
                className={`flex cursor-help items-center gap-1 rounded bg-raised px-1.5 py-0.5 tabular-nums ${total === 0 ? 'text-faint' : 'text-ink'}`}
              >
                <span aria-hidden>{MATERIAL_ICON[m]}</span>
                {total}
              </span>
            </Tip>
          </li>
        );
      })}
    </ul>
  );
}
