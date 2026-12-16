import { relationshipTier, type Human } from '@/sim';
import { SurvivorName } from './SurvivorName';
import { whole } from '../../format';

interface RelationshipListProps {
  human: Human;
  /** Everyone in the group, to look up names. */
  group: readonly Human[];
}

/** How this survivor feels about each other survivor: name, what that makes them, and the points as a bar. */
export function RelationshipList({ human, group }: RelationshipListProps) {
  const feels = (other: Human) => human.info.relationships[other.id] ?? 0;
  const others = group
    .filter((other) => other.id in human.info.relationships)
    .sort((a, b) => feels(b) - feels(a));
  if (others.length === 0) {
    return <p className="py-2 text-muted">No one else in the group yet.</p>;
  }
  return (
    <ul className="rows" aria-label="Relationships">
      {others.map((other) => {
        const points = whole(feels(other));
        return (
          <li key={other.id} className="flex items-center gap-3">
            <span className="w-32 leading-tight">
              <SurvivorName human={other} />
              <span className="block text-xs text-muted">{relationshipTier(points).name}</span>
            </span>
            <span aria-hidden className="meter flex-1">
              <span
                className="bg-accent"
                style={{ width: `${Math.max(0, Math.min(100, points))}%` }}
              />
            </span>
            <span className="w-9 text-right font-bold tabular-nums">{points}</span>
          </li>
        );
      })}
    </ul>
  );
}
