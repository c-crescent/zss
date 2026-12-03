import { produce } from 'immer';
import {
  BASE_RULES,
  CONSTRUCTION_MATERIALS,
  FACILITIES,
  FACILITY_BUILD_NEEDS,
  FACILITY_EFFECTS,
  FACILITY_UPGRADE_NEEDS,
  ITEMS,
  SKILLS,
  type ConstructionMaterial,
  type FacilityDef,
  type FacilityId,
} from '@/content';
import {
  addItem,
  countItem,
  removeItem,
  skillValue,
  traitMod,
  type Human,
  type HumanId,
  type Worked,
} from '../humans';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import type { Construction } from './state';
import { gameOverBlock, isGameOver } from '../gameOver';
import { tooSickReason } from '../infection';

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

/** True for a construction that builds a new facility (not an upgrade, a repair or a demolition). */
export const isNewBuild = (c: Construction) => c.toLevel === 1 && !c.repair && !c.demolish;

/** "being repaired", "being demolished" or "being upgraded"/"being built": what a construction does to its facility. */
export function constructionVerb(c: Construction): string {
  if (c.repair) return 'repaired';
  if (c.demolish) return 'demolished';
  return isNewBuild(c) ? 'built' : 'upgraded';
}

/** Facility slots in use: finished facilities plus new ones being built (upgrades and repairs don't take a slot). */
export function facilitySlotsUsed(state: Pick<GameState, 'base'>): number {
  return state.base.facilities.length + state.base.construction.filter(isNewBuild).length;
}

/**
 * Uses up materials at the base (mutates the draft): from the base
 * inventory first, then survivors at the base in roster order. Call only
 * when the base has them.
 */
export function spendMaterials(
  draft: GameState,
  cost: Partial<Record<ConstructionMaterial, number>>,
): void {
  const atBase = new Set(humansAtBase(draft).map((h) => h.id));
  for (const [material, needed] of Object.entries(cost) as [ConstructionMaterial, number][]) {
    let left = needed;
    const fromBase = Math.min(left, countItem(draft.baseInventory, material));
    draft.baseInventory = removeItem(draft.baseInventory, material, fromBase);
    left -= fromBase;
    for (const human of draft.humans) {
      if (left <= 0) break;
      if (!atBase.has(human.id)) continue;
      const fromHuman = Math.min(left, countItem(human.inventory, material));
      human.inventory = removeItem(human.inventory, material, fromHuman);
      left -= fromHuman;
    }
  }
}

/** The Static Defence's full strength: FACILITY_EFFECTS.staticDefence.pointsPerLevel per level. */
export function staticDefenceMax(state: Pick<GameState, 'base'>): number {
  return facilityLevel(state, 'staticDefence') * FACILITY_EFFECTS.staticDefence.pointsPerLevel;
}

/** Turns a repair still needs at full pace (it may go slower if materials run short). */
export function repairTurnsLeft(state: Pick<GameState, 'base'>): number {
  const missing = Math.max(0, staticDefenceMax(state) - state.base.staticDefence);
  return Math.ceil(missing / FACILITY_EFFECTS.staticDefence.repairPerTurn);
}

// ── Levels and upgrades ─────────────────────────────────────

/** The highest level a facility can reach (FacilityDef.maxLevel, default 1). */
export function maxLevel(facility: FacilityId): number {
  const def: FacilityDef = FACILITIES[facility];
  return def.maxLevel ?? 1;
}

/** A facility's level at the base: 0 if it isn't built, else 1 or more. */
export function facilityLevel(state: Pick<GameState, 'base'>, facility: FacilityId): number {
  if (!state.base.facilities.includes(facility)) return 0;
  return state.base.levels[facility] ?? 1;
}

/** Materials to build a facility (`toLevel` 1), or upgrade it: the cost ÷ BASE_RULES.upgradeDivisor, rounded up. */
export function constructionCost(
  facility: FacilityId,
  toLevel = 1,
): Partial<Record<ConstructionMaterial, number>> {
  const cost = FACILITIES[facility].cost as Partial<Record<ConstructionMaterial, number>>;
  if (toLevel <= 1) return { ...cost };
  return Object.fromEntries(
    Object.entries(cost).map(([m, n]) => [m, Math.ceil((n ?? 0) / BASE_RULES.upgradeDivisor)]),
  );
}

/** Turns of work before Engineering: the build time, or ÷ BASE_RULES.upgradeDivisor (rounded up) for an upgrade. */
export function baseBuildTurns(facility: FacilityId, toLevel = 1): number {
  const turns = FACILITIES[facility].buildTurns;
  return toLevel <= 1 ? turns : Math.ceil(turns / BASE_RULES.upgradeDivisor);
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
  builder: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'> | null,
  toLevel = 1,
): Worked {
  const base = baseBuildTurns(facility, toLevel);
  if (!builder) return { formula: 'build time', working: `${base}`, result: base };
  const engineering = skillValue(builder, 'engineering');
  const per = BASE_RULES.engineeringPerTurnSaved;
  const saved = Math.floor(engineering / per);
  const trait = traitMod(builder, 'workTurns'); // Quick Hands, Slow Hands, Perfectionist
  return {
    formula: `build time − ${SKILLS.engineering.name} ÷ ${per}, rounded down${trait ? ' + traits' : ''}`,
    working: `${base} − ⌊${engineering} ÷ ${per}⌋${trait ? ` ${trait > 0 ? '+' : '−'} ${Math.abs(trait)}` : ''}`,
    result: Math.max(BASE_RULES.minimumBuildTurns, base - saved + trait),
  };
}

/**
 * Turns of work a construction needs with this builder: a build or upgrade
 * at its level; a demolition takes as long as building the facility the
 * first time (level 1), Engineering included. (A repair has no fixed time.)
 */
export function constructionTime(
  c: Construction,
  builder: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'> | null,
): Worked {
  return buildTime(c.facility, builder, c.demolish ? 1 : c.toLevel);
}

/** The survivor building a construction, if any. */
export function builderOf(state: Pick<GameState, 'humans'>, c: Construction): Human | null {
  return state.humans.find((h) => h.id === c.builderId) ?? null;
}

/**
 * Turns of work left on a construction with its current builder, or null
 * if nobody is assigned (it isn't progressing). For a repair, the turns to
 * full strength at full pace.
 */
export function constructionTurnsLeft(
  state: Pick<GameState, 'humans' | 'base'>,
  c: Construction,
): number | null {
  const builder = builderOf(state, c);
  if (!builder) return null;
  if (c.repair) return repairTurnsLeft(state);
  return Math.max(0, constructionTime(c, builder).result - c.workDone);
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
  const def: FacilityDef = FACILITIES[facility];
  if (def.disabled) return `${def.name} isn't available yet.`;
  if (state.base.facilities.includes(facility)) return `${def.name} is already built.`;
  const busy = state.base.construction.find((c) => c.facility === facility);
  if (busy) return `${def.name} is already being ${constructionVerb(busy)}.`;
  const needs = FACILITY_BUILD_NEEDS[facility];
  if (needs && !state.base.facilities.includes(needs)) {
    return `Building the ${def.name} needs a ${FACILITIES[needs].name} first.`;
  }
  if (facilitySlotsUsed(state) >= BASE_RULES.facilitySlots) {
    return `All ${BASE_RULES.facilitySlots} facility slots are in use.`;
  }
  return missingMaterials(state, constructionCost(facility));
}

/** "Needs 1 Wood, 2 Components more at the base.", or null if the base has the materials. */
export function missingMaterials(
  state: GameState,
  cost: Partial<Record<ConstructionMaterial, number>>,
): string | null {
  const have = materialsAtBase(state);
  const missing = (Object.entries(cost) as [ConstructionMaterial, number][])
    .filter(([material, needed]) => have[material] < needed)
    .map(([material, needed]) => `${needed - have[material]} ${ITEMS[material].name}`);
  return missing.length > 0 ? `Needs ${missing.join(', ')} more at the base.` : null;
}

/** Why a built facility can't be upgraded to its next level right now, or null if it can. */
export function canUpgrade(state: GameState, facility: FacilityId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const def = FACILITIES[facility];
  const level = facilityLevel(state, facility);
  if (level === 0) return `${def.name} isn't built.`;
  if (level >= maxLevel(facility)) return `${def.name} is at its highest level.`;
  const needs = FACILITY_UPGRADE_NEEDS[facility];
  if (needs && !state.base.facilities.includes(needs)) {
    return `Upgrading the ${def.name} needs a ${FACILITIES[needs].name} first.`;
  }
  const busy = state.base.construction.find((c) => c.facility === facility);
  if (busy) return `${def.name} is already being ${constructionVerb(busy)}.`;
  // A damaged Static Defence is repaired instead (see staticDefence.ts).
  if (facility === 'staticDefence' && state.base.staticDefence < staticDefenceMax(state)) {
    return `Repair the ${def.name} first.`;
  }
  return missingMaterials(state, constructionCost(facility, level + 1));
}

/**
 * Starts building a facility: uses up its materials and adds it to the
 * construction list, with no builder yet. Returns the state unchanged if it
 * can't be built.
 */
export function startBuilding(state: GameState, facility: FacilityId): GameState {
  if (canBuild(state, facility)) return state;
  return startConstruction(state, facility, 1);
}

/**
 * Starts upgrading a built facility to its next level: uses up the
 * upgrade's materials and adds it to the construction list (it then needs
 * a builder, like any construction). Unchanged if it can't be upgraded.
 */
export function startUpgrade(state: GameState, facility: FacilityId): GameState {
  if (canUpgrade(state, facility)) return state;
  return startConstruction(state, facility, facilityLevel(state, facility) + 1);
}

/** Uses up the materials for `facility` at `toLevel` and adds the construction (call only when allowed). */
function startConstruction(state: GameState, facility: FacilityId, toLevel: number): GameState {
  const cost = constructionCost(facility, toLevel);
  return produce(state, (draft) => {
    spendMaterials(draft, cost);
    draft.base.construction.push({ facility, toLevel, builderId: null, workDone: 0, spent: cost });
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
  const sick = tooSickReason(human, state.turnsElapsed);
  if (sick) return sick;
  if (humansOnMissions(state).has(humanId)) return `${human.info.firstName} is away on a mission.`;
  if (state.base.cooking?.cookId === humanId) return `${human.info.firstName} is cooking.`;
  if (state.base.crafting?.crafterId === humanId) return `${human.info.firstName} is crafting.`;
  if (state.base.traineeId === humanId) return `${human.info.firstName} is training.`;
  const other = constructionBy(state, humanId);
  if (other && other.facility !== facility) {
    const verb = other.demolish ? 'demolishing' : other.repair ? 'repairing' : 'building';
    return `${human.info.firstName} is already ${verb} the ${FACILITIES[other.facility].name}.`;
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
 * no builder (or whose builder is away) don't progress. (Repairs are done by
 * repairStaticDefence, staticDefence.ts; demolitions by advanceDemolition,
 * demolition.ts.) A Static Defence level, new or
 * upgraded, adds its points at full strength.
 */
export function advanceConstruction(draft: GameState): void {
  const away = humansOnMissions(draft);
  const builds = draft.base.construction.filter((c) => !c.repair && !c.demolish);
  for (const c of builds) {
    const builder = builderOf(draft, c);
    if (!builder || away.has(builder.id)) continue;
    c.workDone += 1;
  }
  const finished = builds.filter((c) => {
    const builder = builderOf(draft, c);
    return builder !== null && c.workDone >= buildTime(c.facility, builder, c.toLevel).result;
  });
  for (const c of finished) {
    if (c.facility === 'staticDefence') {
      draft.base.staticDefence += FACILITY_EFFECTS.staticDefence.pointsPerLevel;
    }
    if (c.toLevel > 1) {
      // An upgrade: the facility is already built; it just goes up a level.
      draft.base.levels[c.facility] = c.toLevel;
      continue;
    }
    draft.base.facilities.push(c.facility);
    draft.base.builtAtTurn[c.facility] = draft.turnsElapsed;
    draft.base.levels[c.facility] = 1;
  }
  draft.base.construction = draft.base.construction.filter((c) => !finished.includes(c));
}
