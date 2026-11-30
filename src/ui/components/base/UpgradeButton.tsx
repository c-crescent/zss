import { useState } from 'react';
import { FACILITIES, ITEMS, type ConstructionMaterial, type FacilityId } from '@/content';
import { baseBuildTurns, canUpgrade, constructionCost, facilityLevel, maxLevel } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';

/**
 * Next to a built facility that can go up a level: its level, and a button
 * that starts the upgrade (half the materials and build time, rounded up).
 * Nothing is shown for facilities with only one level.
 */
export function UpgradeButton({ facility }: { facility: FacilityId }) {
  const game = useGameStore((s) => s.game);
  const upgrade = useGameStore((s) => s.upgrade);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const max = maxLevel(facility);
  if (max <= 1) return null;

  const level = facilityLevel(game, facility);
  const name = FACILITIES[facility].name;
  const atMax = level >= max;
  const reason = canUpgrade(game, facility);
  const cost = (
    Object.entries(constructionCost(facility, level + 1)) as [ConstructionMaterial, number][]
  )
    .map(([m, n]) => `${n} ${ITEMS[m].name}`)
    .join(', ');
  const details = atMax
    ? `${name} is at its highest level.`
    : `Upgrade to level ${level + 1}: ${cost}, ${duration(baseBuildTurns(facility, level + 1))} of work.${reason ? ` ${reason}` : ''}`;

  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="text-muted tabular-nums" data-testid={`level-${facility}`}>
        Lv {level}/{max}
      </span>
      {!atMax && (
        <button
          type="button"
          disabled={over || reason !== null}
          title={details}
          aria-label={`Upgrade ${name} to level ${level + 1}`}
          onClick={() => setError(upgrade(facility))}
          className="rounded border border-accent/60 px-1 text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          ↑
        </button>
      )}
      {error && (
        <span role="alert" className="text-warn">
          {error}
        </span>
      )}
    </span>
  );
}
