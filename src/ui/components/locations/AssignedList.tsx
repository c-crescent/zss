import { fullName } from '@/sim';
import { Icon } from '../../art/Icon';
import { SurvivorName } from '../survivors/SurvivorName';
import type { Assignment } from './useAssignment';

/** Who is set up to leave on a mission this turn, each with a × to take them off it. */
export function AssignedList({ assignment }: { assignment: Assignment }) {
  const { assigned, def, remove } = assignment;
  if (assigned.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label={`Assigned to ${def.name.toLowerCase()}`}>
      {assigned.map((h) => (
        <li key={h.id} className="flex items-stretch bg-warn text-sm font-bold text-accent-ink">
          <span className="py-1 pl-2">
            <SurvivorName human={h} />
          </span>
          <button
            type="button"
            onClick={() => remove(h.id)}
            aria-label={`Remove ${fullName(h)}`}
            className="grid w-8 place-items-center hover:bg-accent pointer-coarse:min-h-11 pointer-coarse:w-11"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
