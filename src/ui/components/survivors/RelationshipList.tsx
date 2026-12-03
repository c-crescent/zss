import { relationshipTier, type Human } from '@/sim';
import { SurvivorName } from './SurvivorName';
import { whole } from '../../format';

interface RelationshipListProps {
  human: Human;
  /** Everyone in the group, to look up names. */
  group: readonly Human[];
}

/** How this survivor feels about each other survivor: "Name (Friend) ... 45". */
export function RelationshipList({ human, group }: RelationshipListProps) {
  const others = group.filter((other) => other.id in human.info.relationships);
  if (others.length === 0) {
    return <p className="text-sm text-faint">No one else in the group yet.</p>;
  }
  return (
    <ul className="space-y-0.5 text-sm" aria-label="Relationships">
      {others.map((other) => {
        const points = whole(human.info.relationships[other.id] ?? 0);
        return (
          <li key={other.id} className="flex justify-between gap-2">
            <span>
              <span className="text-ink">
                <SurvivorName human={other} />
              </span>{' '}
              <span className="text-muted">({relationshipTier(points).name})</span>
            </span>
            <span className="tabular-nums">{points}</span>
          </li>
        );
      })}
    </ul>
  );
}
