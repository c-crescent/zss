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
 * `repairPerTurn` points, using only the common materials in
 * `repairMaterials` (1 per `repairPointsPerMaterial` points, times its share,
 * rounded up), as far as the materials at the base go. It ends once it's
 * back to full, or when there is nothing to spend (so it never sits in the
 * queue doing nothing).
 */

const RULES = FACILITY_EFFECTS.staticDefence;

/** The materials a repair uses, each with its share of the cost (see FACILITY_EFFECTS.staticDefence). */
const REPAIR_SHARES = Object.entries(RULES.repairMaterials) as [ConstructionMaterial, number][];

/**
 * Materials to restore `points`: of each material in RULES.repairMaterials,
 * 1 per RULES.repairPointsPerMaterial times its share, rounded up. The others are 0.
 */
export function repairCost(points: number): Record<ConstructionMaterial, number> {
  const cost = Object.fromEntries(CONSTRUCTION_MATERIALS.map((m) => [m, 0])) as Record<
    ConstructionMaterial,
    number
  >;
  for (const [m, share] of REPAIR_SHARES) {
    cost[m] = Math.ceil((points * share) / RULES.repairPointsPerMaterial);
  }
  return cost;
}

/** Points a turn of repair can restore now: up to RULES.repairPerTurn, what's missing, and what the materials allow. */
export function repairablePoints(state: GameState): number {
  const missing = Math.max(0, staticDefenceMax(state) - state.base.staticDefence);
  const have = materialsAtBase(state);
  // The most points each material pays for: repairCost(points)[m] <= have[m].
  const affordable = Math.min(
    ...REPAIR_SHARES.map(([m, share]) =>
      Math.floor((have[m] * RULES.repairPointsPerMaterial) / share),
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
  } else if (draft.base.staticDefence < staticDefenceMax(draft)) {
    // Nothing to spend: end the repair rather than leave it holding up the queue and its builder.
    draft.base.construction = draft.base.construction.filter((c) => c !== repair);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: `${builder.info.firstName} stopped repairing the ${FACILITIES.staticDefence.name}: out of materials.`,
    });
    return;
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
