import { useState } from 'react';
import { FACILITIES, ITEMS, type ConstructionMaterial, type FacilityId } from '@/content';
import { FACILITY_EFFECTS } from '@/content';
import {
  baseBuildTurns,
  canRepairDefence,
  canUpgrade,
  constructionCost,
  facilityLevel,
  maxLevel,
  repairCost,
  staticDefenceMax,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { ButtonTip } from '../ButtonTip';

/**
 * Next to a built facility that can go up a level: its level, and a button
 * that starts the upgrade (half the materials and build time, rounded up).
 * Nothing is shown for facilities with only one level. The Static Defence
 * also shows its points; while it's damaged, a Repair button stands in for
 * the upgrade.
 */
export function UpgradeButton({ facility }: { facility: FacilityId }) {
  const game = useGameStore((s) => s.game);
  const upgrade = useGameStore((s) => s.upgrade);
  const repairDefence = useGameStore((s) => s.repairDefence);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const max = maxLevel(facility);
  if (max <= 1) return null;

  const level = facilityLevel(game, facility);
  const name = FACILITIES[facility].name;
  const atMax = level >= max;
  const reason = canUpgrade(game, facility);
  const listCost = (c: Partial<Record<ConstructionMaterial, number>>) =>
    (Object.entries(c) as [ConstructionMaterial, number][])
      .map(([m, n]) => `${n} ${ITEMS[m].name}`)
      .join(', ');
  const cost = listCost(constructionCost(facility, level + 1));
  const defence = facility === 'staticDefence';
  const damaged = defence && game.base.staticDefence < staticDefenceMax(game);
  const repairReason = damaged ? canRepairDefence(game) : null;
  const repairing = game.base.construction.some((c) => c.facility === facility && c.repair);
  const fx = FACILITY_EFFECTS.staticDefence;
  const repairDetails = `Repair: a builder restores up to ${fx.repairPerTurn} a turn, using ${listCost(repairCost(fx.repairPerTurn))} for a full turn's ${fx.repairPerTurn} points.${repairReason ? ` ${repairReason}` : ''}`;
  const details = atMax
    ? `${name} is at its highest level.`
    : `Upgrade to level ${level + 1}: ${cost}, ${duration(baseBuildTurns(facility, level + 1))} of work.${reason ? ` ${reason}` : ''}`;

  return (
    <span className="contents">
      <span className="mr-auto text-sm text-muted tabular-nums" data-testid={`level-${facility}`}>
        Lv {level}/{max}
        {defence && (
          <>
            {' '}
            ·{' '}
            <span data-testid="static-defence">
              {game.base.staticDefence}/{staticDefenceMax(game)}
            </span>
          </>
        )}
      </span>
      {damaged && !repairing && (
        <ButtonTip content={repairDetails} disabled={over || repairReason !== null}>
          <button
            type="button"
            disabled={over || repairReason !== null}
            aria-label={`Repair ${name}`}
            onClick={() => setError(repairDefence())}
            className="btn btn-sm btn-line"
          >
            Repair
          </button>
        </ButtonTip>
      )}
      {!atMax && !damaged && (
        <ButtonTip content={details} disabled={over || reason !== null}>
          <button
            type="button"
            disabled={over || reason !== null}
            aria-label={`Upgrade ${name} to level ${level + 1}`}
            onClick={() => setError(upgrade(facility))}
            className="btn btn-sm btn-line"
          >
            Upgrade
          </button>
        </ButtonTip>
      )}
      {error && (
        <span role="alert" className="w-full text-sm text-warn">
          {error}
        </span>
      )}
    </span>
  );
}
