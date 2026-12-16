import { useState } from 'react';
import {
  BASE_RULES,
  FACILITIES,
  FACILITY_IDS,
  ITEMS,
  type ConstructionMaterial,
  type FacilityId,
} from '@/content';
import {
  baseBuildTurns,
  canBuild,
  canUpgrade,
  constructionCost,
  facilityLevel,
  facilitySlotsUsed,
  materialsAtBase,
  maxLevel,
  type GameState,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { FacilityArt } from '../../art/FacilityArt';
import { Icon } from '../../art/Icon';
import { BuildScene } from '../../art/scenes';
import { duration } from '../../format';
import { PopupPanel } from '../PopupPanel';
import { CostList } from './CostList';

/** What can be built now comes first, then what can't yet, then what's under way or done. */
function sortFacilities(game: GameState): FacilityId[] {
  const rank = (id: FacilityId) =>
    game.base.facilities.includes(id)
      ? canUpgrade(game, id) === null
        ? 1
        : 4
      : game.base.construction.some((c) => c.facility === id)
        ? 3
        : canBuild(game, id) === null
          ? 0
          : 2;
  return [...FACILITY_IDS].sort((a, b) => rank(a) - rank(b));
}

/**
 * The button that opens the Build sheet, and the sheet: every facility with
 * what it does, what it costs and a button. `freeSlots` draws the button as
 * the base's empty rooms instead.
 */
export function BuildDialog({ freeSlots }: { freeSlots?: number }) {
  const game = useGameStore((s) => s.game);
  const build = useGameStore((s) => s.build);
  const upgrade = useGameStore((s) => s.upgrade);
  const over = useGameOver();
  const [open, setOpen] = useState(false);
  const have = materialsAtBase(game);
  const used = facilitySlotsUsed(game);
  // The order is kept while the sheet is open, so a card doesn't jump away as it's pressed.
  const [order, setOrder] = useState<FacilityId[]>([]);
  const show = () => {
    setOrder(sortFacilities(game));
    setOpen(true);
  };

  return (
    <>
      {freeSlots === undefined ? (
        <button type="button" disabled={over} onClick={show} className="btn">
          <Icon name="plus" />
          Build…
        </button>
      ) : (
        <button
          type="button"
          disabled={over}
          onClick={show}
          aria-label="Build in a free space"
          className="grid min-h-28 w-full flex-1 place-content-center justify-items-center border-3 border-dashed border-line font-display text-lg text-muted enabled:hover:border-accent enabled:hover:text-ink"
        >
          <Icon name="plus" className="h-7 w-7" />
          {freeSlots} free
        </button>
      )}
      <PopupPanel
        open={open}
        onOpenChange={setOpen}
        variant="wide"
        art={<BuildScene />}
        title="Build a facility"
        subtitle={`${used} of ${BASE_RULES.facilitySlots} spaces used`}
        facts={(Object.keys(have) as ConstructionMaterial[]).map((m) => ({
          label: ITEMS[m].name,
          value: have[m],
        }))}
        lead={
          <>
            Materials come from the base inventory and survivors at the base, and are used up when
            building starts. A build needs one survivor assigned to make progress; every{' '}
            {BASE_RULES.engineeringPerTurnSaved} Engineering they have saves {duration(1)}.
          </>
        }
      >
        <ul className="grid gap-3 min-[1100px]:grid-cols-3 sm:grid-cols-2" aria-label="Facilities">
          {order.map((id) => (
            <FacilityOption
              key={id}
              id={id}
              have={have}
              blocked={canBuild(game, id)}
              onBuild={() => build(id)}
              level={facilityLevel(game, id)}
              upgradeBlocked={canUpgrade(game, id)}
              onUpgrade={() => upgrade(id)}
              status={
                game.base.facilities.includes(id)
                  ? 'built'
                  : game.base.construction.some((c) => c.facility === id)
                    ? 'building'
                    : 'none'
              }
            />
          ))}
        </ul>
      </PopupPanel>
    </>
  );
}

interface FacilityOptionProps {
  id: FacilityId;
  have: Record<ConstructionMaterial, number>;
  blocked: string | null;
  status: 'built' | 'building' | 'none';
  onBuild: () => void;
  /** Current level (0 if not built), why it can't be upgraded now, and the upgrade action. */
  level: number;
  upgradeBlocked: string | null;
  onUpgrade: () => void;
}

function FacilityOption({
  id,
  have,
  blocked,
  status,
  onBuild,
  level,
  upgradeBlocked,
  onUpgrade,
}: FacilityOptionProps) {
  const def = FACILITIES[id];
  const max = maxLevel(id);
  // A built facility with a next level shows what its upgrade costs instead of its build.
  const upgradable = status === 'built' && level < max;
  const cost = upgradable ? constructionCost(id, level + 1) : def.cost;
  const turns = upgradable ? baseBuildTurns(id, level + 1) : def.buildTurns;
  const open = status === 'none' || upgradable;
  const why = status === 'none' ? blocked : upgradable ? upgradeBlocked : null;

  return (
    <li
      className={`flex flex-col border-3 bg-panel ${open && !why ? 'border-accent' : 'border-hair'}`}
      aria-label={def.name}
    >
      <div className="grid grid-cols-[88px_minmax(0,1fr)]">
        <div
          className={`relative min-h-22 overflow-hidden ${status === 'building' ? 'hazard' : ''}`}
        >
          <FacilityArt id={id} />
        </div>
        <div className="self-center px-3 py-1.5">
          <h3 className="text-xl">{def.name}</h3>
          <p className={`text-sm ${status === 'none' ? 'text-muted' : 'text-success'}`}>
            {status === 'built'
              ? `Built${max > 1 ? ` · Lv ${level}/${max}${upgradable ? '' : ' (highest level)'}` : ''}`
              : status === 'building'
                ? 'Under construction'
                : `Takes ${duration(turns)}`}
          </p>
        </div>
      </div>
      <p className="px-3 py-2 text-sm">{def.description}</p>
      {open && (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-hair px-3 py-2">
          <div className="min-w-0">
            <CostList cost={cost} have={have} label="Cost" />
            {upgradable && <p className="text-sm text-muted">Upgrade takes {duration(turns)}</p>}
            {why && <p className="text-sm text-warn">{why}</p>}
          </div>
          {status === 'built' ? (
            <button
              type="button"
              disabled={upgradeBlocked !== null}
              onClick={onUpgrade}
              aria-label={`Upgrade ${def.name} to level ${level + 1}`}
              className="ml-auto btn btn-sm"
            >
              Upgrade
            </button>
          ) : (
            <button
              type="button"
              disabled={blocked !== null}
              onClick={onBuild}
              className="ml-auto btn btn-sm"
            >
              Build
            </button>
          )}
        </div>
      )}
    </li>
  );
}
