import type { HumanId } from './humans';
import type { MissionOrder } from './missions';
import { gameOverBlock } from './gameOver';
import { activityOf, type Activity } from './needs';
import type { GameState } from './state';

/**
 * Resting: an order the player gives an idle survivor for one turn, like a
 * mission order (the store keeps the ids until End turn and passes them to
 * resolveTurn). Only resting restores stamina (and eases stress only at a base with a Sleeping Area level 2 or Latrine & Showers); a survivor
 * left idle gets nothing (see applyNeeds). A survivor can rest when they're
 * idle somewhere safe: at the base with no job, or on a visit to a location
 * with no zombies left and no hostile survivor.
 */

type RestState = Pick<
  GameState,
  'humans' | 'missions' | 'locations' | 'turnsElapsed' | 'base' | 'story'
>;

/** Why a survivor busy with `activity` can't rest. */
const BUSY: Record<Exclude<Activity, 'idle' | 'resting'>, string> = {
  building: 'is building',
  cooking: 'is cooking',
  crafting: 'is crafting',
  training: 'is training',
  travelling: 'is travelling',
  driving: 'is travelling',
  scouting: 'is scouting',
  fighting: 'is fighting a horde',
};

/** Why a survivor can't be ordered to rest this turn, or null if they can. */
export function canRest(state: RestState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const name = human.info.firstName;
  const activity = activityOf(state, humanId);
  if (activity !== 'idle' && activity !== 'resting') return `${name} ${BUSY[activity]}.`;
  const mission = state.missions.find((m) => m.humanIds.includes(humanId));
  if (!mission) return null; // idle at the base
  const location = state.locations.find((l) => l.id === mission.locationId);
  if (!location) return 'That location no longer exists.';
  if (location.hidden.zombies !== 'none') {
    return `${location.name} isn’t safe: zombies are still around.`;
  }
  if (location.hidden.npc?.attitude === 'hostile') {
    return `${location.name} isn’t safe: a hostile survivor is there.`;
  }
  return null;
}

/** Rest orders with `humanId` added (on) or taken off (off). */
export function setRestOrder(rests: readonly HumanId[], humanId: HumanId, on: boolean): HumanId[] {
  const without = rests.filter((id) => id !== humanId);
  return on ? [...without, humanId] : without;
}

/**
 * This turn's activities with the rest orders applied: everyone ordered to
 * rest who still can (idle somewhere safe) is `resting`; other orders are
 * dropped.
 */
export function withRest(
  state: RestState,
  activities: Readonly<Record<HumanId, Activity>>,
  rests: readonly HumanId[],
): Record<HumanId, Activity> {
  const next = { ...activities };
  for (const id of rests) {
    if (next[id] === 'idle' && !canRest(state, id)) next[id] = 'resting';
  }
  return next;
}

/**
 * Survivors who'd be idle if the turn ended now, in roster order: idle,
 * not set up for a mission in `orders`, and not ordered to rest (or ordered
 * but no longer able to). Everyone else is doing something this turn.
 */
export function idleThisTurn(
  state: RestState,
  orders: readonly MissionOrder[],
  rests: readonly HumanId[],
): HumanId[] {
  const ordered = new Set(orders.flatMap((o) => o.humanIds));
  return state.humans
    .map((h) => h.id)
    .filter(
      (id) =>
        activityOf(state, id) === 'idle' &&
        !ordered.has(id) &&
        !(rests.includes(id) && !canRest(state, id)),
    );
}

/**
 * Rest orders with everyone idle this turn who can rest added (the
 * player's Auto-Rest setting). Anyone idle somewhere unsafe stays idle.
 */
export function withAutoRest(
  state: RestState,
  orders: readonly MissionOrder[],
  rests: readonly HumanId[],
): HumanId[] {
  const more = idleThisTurn(state, orders, rests).filter(
    (id) => !rests.includes(id) && !canRest(state, id),
  );
  return [...rests, ...more];
}
