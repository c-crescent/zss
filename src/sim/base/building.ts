import { produce } from 'immer';
import {
  BASE_RULES,
  CONSTRUCTION_MATERIALS,
  FACILITIES,
  ITEMS,
  SKILLS,
  type ConstructionMaterial,
  type FacilityId,
} from '@/content';
import {
  addItem,
  countItem,
  removeItem,
  skillValue,
  type Human,
  type HumanId,
  type Worked,
} from '../humans';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import type { Construction } from './state';
import { gameOverBlock, isGameOver } from '../gameOver';

/**
 * Building facilities.
 *
 * Starting a build is an instant action: the materials are used up straight
 * away (from the base inventory first, then from survivors at the base, in
 * roster order). The build then only progresses on turns when exactly one
 * survivor is assigned to it and is at the base (advanceConstruction()).
 * A build can be cancelled at any time, giving its materials back.
 */

// ── Materials ───────────────────────────────────────────────

/** How much of a material the base has: in storage, and carried by survivors who are there. */
export interface MaterialCount {
  stored: number;
  carried: number;
  total: number;
}

/** Each construction material at the base, split into storage and what survivors there carry. */
export function materialBreakdown(state: GameState): Record<ConstructionMaterial, MaterialCount> {
  const atBase = humansAtBase(state);
  const counts = {} as Record<ConstructionMaterial, MaterialCount>;
  for (const material of CONSTRUCTION_MATERIALS) {
    const stored = countItem(state.baseInventory, material);
    const carried = atBase.reduce((sum, h) => sum + countItem(h.inventory, material), 0);
    counts[material] = { stored, carried, total: stored + carried };
  }
  return counts;
}

/** Construction materials available at the base: its inventory plus survivors who are there. */
export function materialsAtBase(state: GameState): Record<ConstructionMaterial, number> {
  const counts = materialBreakdown(state);
  const totals = {} as Record<ConstructionMaterial, number>;
  for (const material of CONSTRUCTION_MATERIALS) totals[material] = counts[material].total;
  return totals;
}

/** Facility slots in use: finished facilities plus ones being built. */
export function facilitySlotsUsed(state: Pick<GameState, 'base'>): number {
  return state.base.facilities.length + state.base.construction.length;
}

// ── Build time ──────────────────────────────────────────────

/**
 * Turns of work a facility needs with this builder: its build time, minus
 * 1 turn for every 5 points of the builder's Engineering (rounded down),
 * but never less than BASE_RULES.minimumBuildTurns. With no builder, the
 * facility's full build time.
 */
export function buildTime(
  facility: FacilityId,
  builder: Pick<Human, 'attributes' | 'trainedSkills'> | null,
): Worked {
  const base = FACILITIES[facility].buildTurns;
  if (!builder) return { formula: 'build time', working: `${base}`, result: base };
  const engineering = skillValue(builder, 'engineering');
  const per = BASE_RULES.engineeringPerTurnSaved;
  const saved = Math.floor(engineering / per);
  return {
    formula: `build time − ${SKILLS.engineering.name} ÷ ${per}, rounded down`,
    working: `${base} − ⌊${engineering} ÷ ${per}⌋`,
    result: Math.max(BASE_RULES.minimumBuildTurns, base - saved),
  };
}

/** The survivor building a construction, if any. */
export function builderOf(state: Pick<GameState, 'humans'>, c: Construction): Human | null {
  return state.humans.find((h) => h.id === c.builderId) ?? null;
}

/**
 * Turns of work left on a construction with its current builder, or null
 * if nobody is assigned (it isn't progressing).
 */
export function constructionTurnsLeft(
  state: Pick<GameState, 'humans'>,
  c: Construction,
): number | null {
  const builder = builderOf(state, c);
  if (!builder) return null;
  return Math.max(0, buildTime(c.facility, builder).result - c.workDone);
}

/** The construction a survivor is building, if any. */
export function constructionBy(
  state: Pick<GameState, 'base'>,
  humanId: HumanId,
): Construction | undefined {
  return state.base.construction.find((c) => c.builderId === humanId);
}

// ── Starting ────────────────────────────────────────────────

/** Why a facility can't be built right now, or null if it can. */
export function canBuild(state: GameState, facility: FacilityId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const def = FACILITIES[facility];
  if (state.base.facilities.includes(facility)) return `${def.name} is already built.`;
  if (state.base.construction.some((c) => c.facility === facility)) {
    return `${def.name} is already being built.`;
  }
  if (facilitySlotsUsed(state) >= BASE_RULES.facilitySlots) {
    return `All ${BASE_RULES.facilitySlots} facility slots are in use.`;
  }
  const have = materialsAtBase(state);
  const missing = (Object.entries(def.cost) as [ConstructionMaterial, number][])
    .filter(([material, needed]) => have[material] < needed)
    .map(([material, needed]) => `${needed - have[material]} ${ITEMS[material].name}`);
  if (missing.length > 0) return `Needs ${missing.join(', ')} more at the base.`;
  return null;
}

/**
 * Starts building a facility: uses up its materials and adds it to the
 * construction list, with no builder yet. Returns the state unchanged if it
 * can't be built.
 */
export function startBuilding(state: GameState, facility: FacilityId): GameState {
  if (canBuild(state, facility)) return state;
  const atBase = new Set(humansAtBase(state).map((h) => h.id));
  const cost = Object.entries(FACILITIES[facility].cost) as [ConstructionMaterial, number][];

  return produce(state, (draft) => {
    for (const [material, needed] of cost) {
      let left = needed;
      // Base inventory first...
      const fromBase = Math.min(left, countItem(draft.baseInventory, material));
      draft.baseInventory = removeItem(draft.baseInventory, material, fromBase);
      left -= fromBase;
      // ...then survivors at the base, in roster order.
      for (const human of draft.humans) {
        if (left <= 0) break;
        if (!atBase.has(human.id)) continue;
        const fromHuman = Math.min(left, countItem(human.inventory, material));
        human.inventory = removeItem(human.inventory, material, fromHuman);
        left -= fromHuman;
      }
    }
    draft.base.construction.push({
      facility,
      builderId: null,
      workDone: 0,
      spent: Object.fromEntries(cost),
    });
  });
}

// ── Builders ────────────────────────────────────────────────

/** Why a survivor can't build this construction, or null if they can. */
export function canAssignBuilder(
  state: GameState,
  facility: FacilityId,
  humanId: HumanId,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const c = state.base.construction.find((x) => x.facility === facility);
  if (!c) return `${FACILITIES[facility].name} isn't being built.`;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (humansOnMissions(state).has(humanId)) return `${human.info.firstName} is away on a mission.`;
  if (state.base.fortifierIds.includes(humanId)) {
    return `${human.info.firstName} is fortifying the base.`;
  }
  if (state.base.cooking?.cookId === humanId) return `${human.info.firstName} is cooking.`;
  const other = constructionBy(state, humanId);
  if (other && other.facility !== facility) {
    return `${human.info.firstName} is already building the ${FACILITIES[other.facility].name}.`;
  }
  return null;
}

/**
 * Makes a survivor the builder of a construction, replacing any current
 * builder (only one at a time). Pass null to remove the builder. Instant.
 */
export function assignBuilder(
  state: GameState,
  facility: FacilityId,
  humanId: HumanId | null,
): GameState {
  if (humanId !== null && canAssignBuilder(state, facility, humanId)) return state;
  return produce(state, (draft) => {
    const c = draft.base.construction.find((x) => x.facility === facility);
    if (c) c.builderId = humanId;
  });
}

// ── Cancelling ──────────────────────────────────────────────

/** Cancels a construction and gives all its materials back to the base inventory. Instant. */
export function cancelConstruction(state: GameState, facility: FacilityId): GameState {
  const c = state.base.construction.find((x) => x.facility === facility);
  if (!c || isGameOver(state)) return state;
  return produce(state, (draft) => {
    for (const [material, amount] of Object.entries(c.spent) as [ConstructionMaterial, number][]) {
      draft.baseInventory = addItem(draft.baseInventory, material, amount, draft.turnsElapsed);
    }
    draft.base.construction = draft.base.construction.filter((x) => x.facility !== facility);
  });
}

// ── Turn phase ──────────────────────────────────────────────

/**
 * Turn phase: every construction whose builder is at the base gets a turn
 * of work; finished ones move to the base's facilities. Constructions with
 * no builder (or whose builder is away) don't progress.
 */
export function advanceConstruction(draft: GameState): void {
  const away = humansOnMissions(draft);
  for (const c of draft.base.construction) {
    const builder = builderOf(draft, c);
    if (!builder || away.has(builder.id)) continue;
    c.workDone += 1;
  }
  const finished = draft.base.construction.filter((c) => {
    const builder = builderOf(draft, c);
    return builder !== null && c.workDone >= buildTime(c.facility, builder).result;
  });
  for (const c of finished) {
    draft.base.facilities.push(c.facility);
    draft.base.builtAtTurn[c.facility] = draft.turnsElapsed;
  }
  draft.base.construction = draft.base.construction.filter((c) => !finished.includes(c));
}
