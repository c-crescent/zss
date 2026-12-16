import { produce } from 'immer';
import { COMBAT_RULES, ITEMS, itemDef, type ItemCategoryId, type ItemId } from '@/content';
import {
  addStack,
  canReceive,
  ensureEquipped,
  maxReceivable,
  takeFromStack,
  tooHeavyToTravel,
  type Human,
  type HumanId,
} from '../humans';
import { addLog } from '../log';
import { planReturn } from '../missions';
import { createRng } from '../rng';
import type { GameState } from '../state';
import { alertChance, hordeThreat } from './chances';
import { foeAt } from './horde';
import { activeVisitAt } from './party';
import { gameOverBlock } from '../gameOver';
import { recordLooted } from '../uniques';

/**
 * Looting a location during a visit, and leaving it. Both are instant
 * actions. Looting rolls a d100 against the alert chance, using the run's
 * turn-by-turn random stream (GameState.rng), so it's repeatable for a seed.
 */

/**
 * Why nothing at all can be taken from the location right now (whoever
 * takes what), or null: nobody there, an alerted horde, or a hostile
 * survivor guarding the place (they must be dealt with first).
 */
export function lootBlock(state: GameState, locationId: string): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return 'Nobody is at this location.';
  if (visit.mission.encounter) {
    return visit.mission.encounter.hostile
      ? 'A hostile survivor is attacking: fight them off or flee first.'
      : 'The horde is alerted: fight it off or flee first.';
  }
  const npc = visit.location.hidden.npc;
  if (npc?.attitude === 'hostile') {
    return `${npc.human.info.firstName} is hostile and won’t let anyone take anything: scare them off or attack them first.`;
  }
  return null;
}

/**
 * Why `humanId` can't take `quantity` items from the location's stack at
 * `stackIndex`, or null if they can.
 */
export function canLoot(
  state: GameState,
  locationId: string,
  stackIndex: number,
  humanId: HumanId,
  quantity: number,
): string | null {
  const blocked = lootBlock(state, locationId);
  if (blocked) return blocked;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return 'Nobody is at this location.';
  const human = visit.party.find((h) => h.id === humanId);
  if (!human) return 'That survivor isn’t here.';
  const stack = visit.location.hidden.items[stackIndex];
  if (!stack) return 'That item is gone.';
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > stack.quantity) {
    return `Choose between 1 and ${stack.quantity}.`;
  }
  return canReceive(human, stack, quantity);
}

export interface LootResult {
  state: GameState;
  /** True if this pickup alerted the horde. */
  alerted: boolean;
}

/**
 * Moves items from the location to a survivor, then rolls to see whether
 * the horde noticed. If it did, an encounter starts (and looting stops).
 * Returns the state unchanged if it isn't allowed (see canLoot).
 */
export function lootStack(
  state: GameState,
  locationId: string,
  stackIndex: number,
  humanId: HumanId,
  quantity: number,
): LootResult {
  if (canLoot(state, locationId, stackIndex, humanId, quantity)) return { state, alerted: false };
  const visit = activeVisitAt(state, locationId);
  if (!visit) return { state, alerted: false };

  const chance = alertChance(
    visit.location.hidden.zombies,
    visit.party,
    state.turnsElapsed,
    foeAt(state, visit.location),
  ).result;
  const rng = createRng(state.rng);
  const roll = rng.int(1, COMBAT_RULES.dieSides);
  const alerted = roll <= chance;

  const next = produce(state, (draft) => {
    const location = draft.locations.find((l) => l.id === locationId);
    const human = draft.humans.find((h) => h.id === humanId);
    const mission = draft.missions.find((m) => m.id === visit.mission.id);
    if (!location || !human || !mission) return;

    const { taken, rest } = takeFromStack(location.hidden.items, stackIndex, quantity);
    if (!taken) return;
    location.hidden.items = rest;
    human.inventory = ensureEquipped(addStack(human.inventory, taken));
    recordLooted(draft, taken.item); // a unique leaves the pool for good
    draft.rng = rng.state();

    if (alerted) {
      mission.encounter = { threat: hordeThreat(location.hidden.zombies).result };
      addLog(draft, {
        turn: draft.turnsElapsed,
        tone: 'danger',
        locationId,
        message: `${human.info.firstName} was heard taking the ${ITEMS[taken.item].name}. The horde is coming!`,
      });
    }
  });
  return { state: next, alerted };
}

/**
 * True when nothing done at this location can alert the horde (none there,
 * cleared out, or the group is stealthy enough for a 0% chance). Then there's
 * no roll to take, so moving a whole kind of item at once is safe.
 */
export function visitIsQuiet(state: GameState, locationId: string): boolean {
  const visit = activeVisitAt(state, locationId);
  if (!visit || visit.mission.encounter) return false;
  return (
    alertChance(
      visit.location.hidden.zombies,
      visit.party,
      state.turnsElapsed,
      foeAt(state, visit.location),
    ).result === 0
  );
}

/** Whether a stack is in `category` ("similar" means the same kind of thing: food, medicine, ...). */
const inCategory = (stack: { item: ItemId }, category: ItemCategoryId) =>
  itemDef(stack.item).category === category;

/**
 * Why `humanId` can't take every stack of `category` (all the food, all the
 * medicine, ...) from the location at once, or null if they can take
 * something. They take as much as they can carry, so this only refuses when
 * looting is blocked or they can carry none of it.
 */
export function canLootAll(
  state: GameState,
  locationId: string,
  humanId: HumanId,
  category: ItemCategoryId,
): string | null {
  const blocked = lootBlock(state, locationId);
  if (blocked) return blocked;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return 'Nobody is at this location.';
  const human = visit.party.find((h) => h.id === humanId);
  if (!human) return 'That survivor isn’t here.';
  const stacks = visit.location.hidden.items.filter((s) => inCategory(s, category));
  if (stacks.length === 0) return 'Nothing like that is left.';
  if (!stacks.some((s) => maxReceivable(human, s) > 0)) {
    return `${human.info.firstName} can't carry any more of these.`;
  }
  return null;
}

/**
 * Moves every stack of `category` (all the food, all the medicine, ...) from the location to a survivor, as much as
 * they can carry. A quiet visit (`visitIsQuiet`) needs no roll, so the random
 * stream is untouched. Otherwise each stack taken is one pickup with its own
 * alert roll, exactly as if the player had pressed Take on it, and taking
 * stops as soon as the horde is alerted. Returns the state unchanged if it
 * isn't allowed.
 */
export function lootAllOf(
  state: GameState,
  locationId: string,
  humanId: HumanId,
  category: ItemCategoryId,
): GameState {
  if (canLootAll(state, locationId, humanId, category)) return state;
  const quiet = visitIsQuiet(state, locationId);
  let current = state;
  let i = 0;
  for (;;) {
    const human = current.humans.find((h) => h.id === humanId);
    const items = current.locations.find((l) => l.id === locationId)?.hidden.items ?? [];
    const stack = items[i];
    if (!human || !stack) return current;
    if (!inCategory(stack, category)) {
      i++;
      continue;
    }
    const n = maxReceivable(human, stack);
    if (n === 0) {
      i++;
      continue;
    }
    if (quiet) {
      current = produce(current, (draft) => {
        const location = draft.locations.find((l) => l.id === locationId);
        const taker = draft.humans.find((h) => h.id === humanId);
        if (!location || !taker) return;
        const { taken, rest } = takeFromStack(location.hidden.items, i, n);
        if (!taken) return;
        location.hidden.items = rest;
        taker.inventory = ensureEquipped(addStack(taker.inventory, taken));
        recordLooted(draft, taken.item);
      });
    } else {
      const result = lootStack(current, locationId, i, humanId, n);
      current = result.state;
      if (result.alerted) return current;
    }
    if (n < stack.quantity) i++; // a partial take leaves the stack in place
  }
}

/** Why the group can't head home right now, or null if they can. */
export function canLeave(state: GameState, locationId: string): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return 'Nobody is at this location.';
  if (visit.mission.encounter) return 'The horde won’t let you just walk away: fight or flee.';
  const npc = visit.location.hidden.npc;
  if (npc?.attitude === 'hostile') {
    return `${npc.human.info.firstName} is hostile and won’t let the group walk away: scare them off or attack them first.`;
  }
  return partyTooHeavy(visit.party);
}

/** Why a group can't travel because someone carries too much, or null. */
export function partyTooHeavy(party: readonly Human[]): string | null {
  for (const h of party) {
    const heavy = tooHeavyToTravel(h);
    if (heavy) return `${heavy} Put something down first.`;
  }
  return null;
}

/** Sends the group home, starting this turn (the trip back takes the location's distance). */
export function leaveLocation(state: GameState, locationId: string): GameState {
  if (canLeave(state, locationId)) return state;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return state;
  return produce(state, (draft) => {
    const mission = draft.missions.find((m) => m.id === visit.mission.id);
    if (mission) {
      mission.leftSiteAtTurn = draft.turnsElapsed;
      planReturn(draft, mission); // known straight away, so the trip home shows its length
    }
  });
}
