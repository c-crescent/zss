import { produce } from 'immer';
import {
  BASE_RULES,
  FACILITIES,
  FACILITY_EFFECTS,
  ITEMS,
  SKILLS,
  WEAPON_TIERS,
  UNIQUE_ITEM_IDS,
  WORKSHOP_RULES,
  itemDef,
  type ConstructionMaterial,
  type CraftCost,
  type ItemId,
} from '@/content';
import { gameOverBlock } from '../gameOver';
import {
  addItem,
  skillValue,
  traitMod,
  weaponTier,
  type Human,
  type HumanId,
  type Worked,
} from '../humans';
import { addLog } from '../log';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import { constructionBy, facilityLevel, missingMaterials, spendMaterials } from './building';
import { tooSickReason } from '../infection';

/**
 * Crafting at the Workshop (recipes and tiers in WORKSHOP_RULES,
 * src/content/workshop.ts). One survivor at the base crafts one thing at a
 * time: a weapon or a batch of weapon supplies. Starting is instant and uses
 * the materials up (base storage first, then survivors at the base);
 * cancelling gives them back to base storage. The `advanceCrafting` phase
 * adds a turn of work while the crafter is assigned, and when it reaches
 * `craftTime` the item goes into base storage. Crafting is busy work, like
 * building. If the crafter dies the job waits for someone else.
 */

/** A recipe: materials, turns of work before Engineering, and how many it makes. */
export interface Recipe extends CraftCost {
  makes: number;
  /** "Tier 2" for a weapon, "Supplies" for the rest. */
  group: string;
}

/** Whether the base has a Workshop. */
export const hasWorkshop = (state: Pick<GameState, 'base'>) =>
  facilityLevel(state, WORKSHOP_RULES.facility) > 0;

/** Whether a survivor is the one crafting. */
export const isCrafting = (state: Pick<GameState, 'base'>, humanId: HumanId) =>
  state.base.crafting?.crafterId === humanId;

/** The Workshop's level (0 if not built), which is what `recipeFor` and `craftTime` take. */
export const workshopLevel = (state: Pick<GameState, 'base'>) =>
  facilityLevel(state, WORKSHOP_RULES.facility);

/**
 * What it takes to craft `item`, or null if it can't be crafted. From the
 * Forge level (Workshop level 2) it takes fewer turns and supplies make more.
 */
export function recipeFor(item: ItemId, level = 1): Recipe | null {
  const recipe = baseRecipeFor(item);
  const forge = FACILITY_EFFECTS.workshop;
  if (!recipe || level < forge.forgeLevel) return recipe;
  const isSupply = recipe.group === 'Supplies';
  return {
    ...recipe,
    turns: Math.max(1, recipe.turns - forge.turnsSaved),
    makes: isSupply ? Math.round(recipe.makes * forge.supplyMultiplier) : recipe.makes,
  };
}

function baseRecipeFor(item: ItemId): Recipe | null {
  if (UNIQUE_ITEM_IDS.includes(item)) return null; // one of a kind: never crafted
  const tier = weaponTier(item);
  if (tier !== null) {
    const craft = WORKSHOP_RULES.weaponTiers[tier - 1];
    const def = WEAPON_TIERS[tier - 1];
    if (!craft || !def) return null;
    return { cost: craft.cost, turns: craft.turns, makes: 1, group: def.name };
  }
  const supplies: Partial<Record<ItemId, CraftCost & { makes: number }>> = WORKSHOP_RULES.supplies;
  const supply = supplies[item];
  return supply ? { ...supply, group: 'Supplies' } : null;
}

/** Everything that can be crafted: weapons by tier (cheapest first within one), then supplies. */
export function craftableItems(): ItemId[] {
  const weapons = (Object.keys(ITEMS) as ItemId[])
    .filter((id) => itemDef(id).category === 'weapon' && recipeFor(id) !== null)
    .sort(
      (a, b) =>
        (weaponTier(a) ?? 0) - (weaponTier(b) ?? 0) ||
        ITEMS[a].value - ITEMS[b].value ||
        ITEMS[a].name.localeCompare(ITEMS[b].name),
    );
  return [...weapons, ...(Object.keys(WORKSHOP_RULES.supplies) as ItemId[])];
}

/**
 * Turns of work to craft `item` with this crafter: the recipe's turns minus
 * 1 for every BASE_RULES.engineeringPerTurnSaved Engineering (rounded down),
 * at least BASE_RULES.minimumBuildTurns. With no crafter, the full time.
 */
export function craftTime(
  item: ItemId,
  crafter: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'> | null,
  level = 1,
): Worked {
  const base = recipeFor(item, level)?.turns ?? 0;
  if (!crafter) return { formula: 'craft time', working: `${base}`, result: base };
  const engineering = skillValue(crafter, 'engineering');
  const per = BASE_RULES.engineeringPerTurnSaved;
  const trait = traitMod(crafter, 'workTurns'); // Quick Hands, Slow Hands, Perfectionist
  return {
    formula: `craft time − ${SKILLS.engineering.name} ÷ ${per}, rounded down${trait ? ' + traits' : ''}`,
    working: `${base} − ⌊${engineering} ÷ ${per}⌋${trait ? ` ${trait > 0 ? '+' : '−'} ${Math.abs(trait)}` : ''}`,
    result: Math.max(BASE_RULES.minimumBuildTurns, base - Math.floor(engineering / per) + trait),
  };
}

/** The crafter of the current job, if there's one. */
export function crafterOf(state: Pick<GameState, 'base' | 'humans'>): Human | null {
  const id = state.base.crafting?.crafterId;
  return state.humans.find((h) => h.id === id) ?? null;
}

/** Turns of work left on the current job, or null with no job or no crafter (it isn't progressing). */
export function craftingTurnsLeft(state: Pick<GameState, 'base' | 'humans'>): number | null {
  const job = state.base.crafting;
  const crafter = crafterOf(state);
  if (!job || !crafter) return null;
  return Math.max(0, craftTime(job.item, crafter, workshopLevel(state)).result - job.workDone);
}

/** Why a survivor can't be the crafter (whatever the job), or null if they can. */
function crafterBlocked(state: GameState, humanId: HumanId): string | null {
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const first = human.info.firstName;
  const sick = tooSickReason(human, state.turnsElapsed);
  if (sick) return sick;
  if (isCrafting(state, humanId)) return `${first} is already crafting.`;
  if (humansOnMissions(state).has(humanId)) return `${first} is away on a mission.`;
  if (constructionBy(state, humanId)) return `${first} is building.`;
  if (state.base.cooking?.cookId === humanId) return `${first} is cooking.`;
  if (state.base.traineeId === humanId) return `${first} is training.`;
  return null;
}

/** Why `humanId` can't start crafting `item` right now, or null if they can. */
export function canStartCrafting(state: GameState, humanId: HumanId, item: ItemId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!hasWorkshop(state)) return `Build a ${FACILITIES[WORKSHOP_RULES.facility].name} to craft.`;
  if (state.base.crafting) return 'Something is already being crafted.';
  const recipe = recipeFor(item);
  if (!recipe) return `${ITEMS[item].name} can’t be crafted.`;
  return crafterBlocked(state, humanId) ?? missingMaterials(state, recipe.cost);
}

/** Uses the materials and sets `humanId` to craft `item`. Instant; unchanged if refused. */
export function startCrafting(state: GameState, humanId: HumanId, item: ItemId): GameState {
  if (canStartCrafting(state, humanId, item)) return state;
  const recipe = recipeFor(item);
  if (!recipe) return state;
  const spent = { ...recipe.cost } as Partial<Record<ConstructionMaterial, number>>;
  return produce(state, (draft) => {
    spendMaterials(draft, spent);
    draft.base.crafting = { crafterId: humanId, item, workDone: 0, spent };
  });
}

/** Why `humanId` can't take over the current job (one whose crafter is gone), or null if they can. */
export function canAssignCrafter(state: GameState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!state.base.crafting) return 'Nothing is being crafted.';
  return crafterBlocked(state, humanId);
}

/** Puts `humanId` on the current job. Instant; unchanged if refused. */
export function assignCrafter(state: GameState, humanId: HumanId): GameState {
  if (canAssignCrafter(state, humanId)) return state;
  return produce(state, (draft) => {
    if (draft.base.crafting) draft.base.crafting.crafterId = humanId;
  });
}

/** Stops the current job and puts its materials back in base storage. Instant. */
export function cancelCrafting(state: GameState): GameState {
  if (!state.base.crafting || gameOverBlock(state)) return state;
  return produce(state, (draft) => {
    const job = draft.base.crafting;
    if (!job) return;
    for (const [material, n] of Object.entries(job.spent) as [ConstructionMaterial, number][]) {
      draft.baseInventory = addItem(draft.baseInventory, material, n, draft.turnsElapsed);
    }
    draft.base.crafting = null;
  });
}

/**
 * Turn phase: a turn of work on the current job while its crafter is
 * assigned and at the base. Once done, what it makes goes into base storage
 * (even over the storage limit, like a cooked meal), it's logged, and the
 * crafter is free.
 */
export function advanceCrafting(draft: GameState): void {
  const job = draft.base.crafting;
  const crafter = crafterOf(draft);
  if (!job || !crafter || humansOnMissions(draft).has(crafter.id)) return;
  job.workDone += 1;
  const level = workshopLevel(draft);
  if (job.workDone < craftTime(job.item, crafter, level).result) return;
  const makes = recipeFor(job.item, level)?.makes ?? 1;
  draft.baseInventory = addItem(draft.baseInventory, job.item, makes, draft.turnsElapsed);
  draft.base.crafting = null;
  const name = ITEMS[job.item].name;
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    message: `${crafter.info.firstName} crafted ${makes > 1 ? `${makes} ${name}` : `a ${name}`} at the Workshop.`,
  });
}
