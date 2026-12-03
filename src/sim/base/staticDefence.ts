import { produce } from 'immer';
import {
  CONSTRUCTION_MATERIALS,
  FACILITIES,
  FACILITY_EFFECTS,
  type ConstructionMaterial,
} from '@/content';
import { gameOverBlock } from '../gameOver';
import { addLog } from '../log';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import {
  builderOf,
  constructionVerb,
  facilityLevel,
  materialsAtBase,
  missingMaterials,
  staticDefenceMax,
  spendMaterials,
} from './building';

/**
 * The Static Defence: the base's own fortification (numbers in
 * FACILITY_EFFECTS.staticDefence). Each level adds 100 points, at full
 * strength. Attacks take their strength off it first (events/run.ts); the
 * loss stays until it's repaired. Repairing stands in for upgrading while
 * it's damaged: a construction marked `repair`, which needs one builder at
 * the base like any other. Each turn the builder restores up to
 * `repairPerTurn` points, using 1 of each construction material per
 * `repairPointsPerMaterial` points, times its `repairMaterialFactor` (Wood
 * less), rounded up, as far as the materials
 * at the base go. It ends once it's back to full.
 */

const RULES = FACILITY_EFFECTS.staticDefence;

/** A material's share of the repair cost: 1, or less where repairMaterialFactor says so. */
const factorOf = (m: ConstructionMaterial): number =>
  (RULES.repairMaterialFactor as Partial<Record<ConstructionMaterial, number>>)[m] ?? 1;

/**
 * Materials to restore `points`: of each construction material, 1 per
 * RULES.repairPointsPerMaterial times its factor (Wood 0.75), rounded up.
 */
export function repairCost(points: number): Record<ConstructionMaterial, number> {
  return Object.fromEntries(
    CONSTRUCTION_MATERIALS.map((m) => [
      m,
      Math.ceil((points * factorOf(m)) / RULES.repairPointsPerMaterial),
    ]),
  ) as Record<ConstructionMaterial, number>;
}

/** Points a turn of repair can restore now: up to RULES.repairPerTurn, what's missing, and what the materials allow. */
export function repairablePoints(state: GameState): number {
  const missing = Math.max(0, staticDefenceMax(state) - state.base.staticDefence);
  const have = materialsAtBase(state);
  // The most points each material pays for: repairCost(points)[m] <= have[m].
  const affordable = Math.min(
    ...CONSTRUCTION_MATERIALS.map((m) =>
      Math.floor((have[m] * RULES.repairPointsPerMaterial) / factorOf(m)),
    ),
  );
  return Math.min(RULES.repairPerTurn, missing, affordable);
}

/**
 * Why a repair under way can't restore anything this turn, whoever builds
 * it: "Needs 1 Electronic Parts more at the base.", or null if it can go on.
 * Materials count from base storage and everyone at the base, so a survivor
 * leaving with the last of a material stalls the repair until it's back.
 */
export function repairStalledBy(state: GameState): string | null {
  if (state.base.staticDefence >= staticDefenceMax(state)) return null;
  return missingMaterials(state, repairCost(1));
}

/** Why the Static Defence can't be repaired now, or null if it can. */
export function canRepairDefence(state: GameState): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const name = FACILITIES.staticDefence.name;
  if (facilityLevel(state, 'staticDefence') === 0) return `${name} isn't built.`;
  if (state.base.staticDefence >= staticDefenceMax(state)) return `${name} isn't damaged.`;
  const busy = state.base.construction.find((c) => c.facility === 'staticDefence');
  if (busy) return `${name} is already being ${constructionVerb(busy)}.`;
  return missingMaterials(state, repairCost(1));
}

/** Starts repairing the Static Defence (it then needs a builder). Instant; unchanged if not allowed. */
export function startDefenceRepair(state: GameState): GameState {
  if (canRepairDefence(state)) return state;
  return produce(state, (draft) => {
    draft.base.construction.push({
      facility: 'staticDefence',
      toLevel: facilityLevel(draft, 'staticDefence'),
      builderId: null,
      workDone: 0,
      spent: {},
      repair: true,
    });
  });
}

/**
 * Turn phase, after advanceConstruction: a repair whose builder is at the
 * base restores what this turn allows and uses its materials; back at full,
 * the repair ends (logged).
 */
export function repairStaticDefence(draft: GameState): void {
  const repair = draft.base.construction.find((c) => c.repair);
  if (!repair) return;
  const builder = builderOf(draft, repair);
  if (!builder || humansOnMissions(draft).has(builder.id)) return;
  const points = repairablePoints(draft);
  if (points > 0) {
    spendMaterials(draft, repairCost(points));
    draft.base.staticDefence += points;
  }
  if (draft.base.staticDefence >= staticDefenceMax(draft)) {
    draft.base.construction = draft.base.construction.filter((c) => c !== repair);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${builder.info.firstName} finished repairing the ${FACILITIES.staticDefence.name} (${draft.base.staticDefence}).`,
    });
  }
}
