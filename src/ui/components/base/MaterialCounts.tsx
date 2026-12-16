import { CONSTRUCTION_MATERIALS, ITEMS } from '@/content';
import { materialBreakdown } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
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
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-base" aria-label="Base materials">
      {CONSTRUCTION_MATERIALS.map((m) => {
        const { stored, carried, total } = counts[m];
        const { name, description } = ITEMS[m];
        return (
          <li key={m}>
            <Tip
              content={
                <div className="space-y-1">
                  <p className="font-extrabold">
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
                role="img"
                aria-label={`${name}: ${total}`}
                className={`flex min-h-8 cursor-help items-center gap-1.5 font-extrabold tabular-nums ${total === 0 ? 'text-faint' : 'text-ink'}`}
              >
                <span className="text-muted">
                  <Icon name={MATERIAL_ICON[m]} className="h-5 w-5" />
                </span>
                {total}
              </span>
            </Tip>
          </li>
        );
      })}
    </ul>
  );
}
