import { produce } from 'immer';
import {
  BASE_RULES,
  FACILITIES,
  ITEMS,
  WORKSHOP_RULES,
  type ConstructionMaterial,
  type FacilityId,
} from '@/content';
import { gameOverBlock } from '../gameOver';
import { addItem } from '../humans';
import { addLog } from '../log';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import {
  builderOf,
  constructionCost,
  constructionTime,
  constructionVerb,
  facilityLevel,
} from './building';

/**
 * Demolishing a built facility: a construction marked `demolish` that needs
 * one builder at the base like any other, and takes as long as building the
 * facility the first time (constructionTime). The facility keeps working
 * until it comes down; then it's gone, its slot is free, and
 * BASE_RULES.demolishRefundShare of everything it cost (build plus upgrades)
 * goes into base storage. Cancelling loses only the work done.
 */

/** Materials a demolition gives back: the share of the build and every upgrade up to its level, each rounded down. */
export function demolitionRefund(
  state: Pick<GameState, 'base'>,
  facility: FacilityId,
): Partial<Record<ConstructionMaterial, number>> {
  const total: Partial<Record<ConstructionMaterial, number>> = {};
  for (let level = 1; level <= facilityLevel(state, facility); level++) {
    for (const [m, n] of Object.entries(constructionCost(facility, level)) as [
      ConstructionMaterial,
      number,
    ][]) {
      total[m] = (total[m] ?? 0) + n;
    }
  }
  const refund: Partial<Record<ConstructionMaterial, number>> = {};
  for (const [m, n] of Object.entries(total) as [ConstructionMaterial, number][]) {
    const back = Math.floor(n * BASE_RULES.demolishRefundShare);
    if (back > 0) refund[m] = back;
  }
  return refund;
}

/** Why a facility can't be demolished now, or null if it can. */
export function canDemolish(state: GameState, facility: FacilityId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const name = FACILITIES[facility].name;
  if (facilityLevel(state, facility) === 0) return `${name} isn't built.`;
  const busy = state.base.construction.find((c) => c.facility === facility);
  if (busy) return `${name} is already being ${constructionVerb(busy)}.`;
  return null;
}

/** Starts demolishing a built facility (it then needs a builder). Unchanged if not allowed. */
export function startDemolition(state: GameState, facility: FacilityId): GameState {
  if (canDemolish(state, facility)) return state;
  return produce(state, (draft) => {
    draft.base.construction.push({
      facility,
      toLevel: facilityLevel(draft, facility),
      builderId: null,
      workDone: 0,
      spent: {},
      demolish: true,
    });
  });
}

/** A copy of a facility record without `facility`. */
function withoutKey<T>(
  record: Partial<Record<FacilityId, T>>,
  facility: FacilityId,
): Partial<Record<FacilityId, T>> {
  return Object.fromEntries(Object.entries(record).filter(([f]) => f !== facility));
}

/** "3 Wood, 1 Components", or "nothing". */
function materialList(materials: Partial<Record<ConstructionMaterial, number>>): string {
  const parts = (Object.entries(materials) as [ConstructionMaterial, number][]).map(
    ([m, n]) => `${n} ${ITEMS[m].name}`,
  );
  return parts.length > 0 ? parts.join(', ') : 'nothing';
}

/**
 * Turn phase, after advanceConstruction: a turn of work on each demolition
 * whose builder is at the base. A finished one removes the facility (and
 * what it was doing: the Static Defence's points, the meal being cooked,
 * the trainee, the Workshop's job, its materials back in storage), puts the
 * refund in base storage (even over the storage limit) and is logged.
 */
export function advanceDemolition(draft: GameState): void {
  const away = humansOnMissions(draft);
  for (const c of draft.base.construction.filter((x) => x.demolish)) {
    const builder = builderOf(draft, c);
    if (!builder || away.has(builder.id)) continue;
    c.workDone += 1;
    if (c.workDone < constructionTime(c, builder).result) continue;

    const { facility } = c;
    const refund = demolitionRefund(draft, facility);
    for (const [m, n] of Object.entries(refund) as [ConstructionMaterial, number][]) {
      draft.baseInventory = addItem(draft.baseInventory, m, n, draft.turnsElapsed);
    }
    draft.base.facilities = draft.base.facilities.filter((f) => f !== facility);
    draft.base.levels = withoutKey(draft.base.levels, facility);
    draft.base.builtAtTurn = withoutKey(draft.base.builtAtTurn, facility);
    draft.base.construction = draft.base.construction.filter((x) => x !== c);
    if (facility === 'staticDefence') draft.base.staticDefence = 0;
    if (facility === 'kitchen') draft.base.cooking = null;
    if (facility === 'trainingArea') draft.base.traineeId = null;
    if (facility === WORKSHOP_RULES.facility && draft.base.crafting) {
      const spent = draft.base.crafting.spent;
      for (const [m, n] of Object.entries(spent) as [ConstructionMaterial, number][]) {
        draft.baseInventory = addItem(draft.baseInventory, m, n, draft.turnsElapsed);
      }
      draft.base.crafting = null;
    }
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'info',
      message: `${builder.info.firstName} demolished the ${FACILITIES[facility].name}: ${materialList(refund)} recovered.`,
    });
  }
}
