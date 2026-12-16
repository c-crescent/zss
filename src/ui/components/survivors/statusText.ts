import { FACILITIES, ITEMS } from '@/content';
import {
  activityOf,
  constructionBy,
  constructionTurnsLeft,
  craftingTurnsLeft,
  whereabouts,
  type GameState,
  type HumanId,
  type MissionOrder,
} from '@/sim';
import { duration } from '../../format';
import { whereaboutsText } from '../../whereaboutsText';

export type StatusTone = 'base' | 'assigned' | 'mission' | 'building' | 'resting';

/** What a survivor is doing, as a title, an optional detail and a tone: at base (maybe at work), assigned this turn, or out on a mission. */
export function statusText(
  game: GameState,
  orders: readonly MissionOrder[],
  resting: boolean,
  humanId: HumanId,
): { title: string; detail: string | undefined; tone: StatusTone } {
  const where = whereabouts(game, orders, humanId);
  const { title, detail } = whereaboutsText(where, game.base.name);
  const building = where.type === 'base' ? constructionBy(game, humanId) : undefined;
  if (building) {
    const left = constructionTurnsLeft(game, building);
    const verb = building.repair ? 'Repairing' : building.demolish ? 'Demolishing' : 'Building';
    return {
      tone: 'building',
      title: `${verb} ${FACILITIES[building.facility].name}`,
      detail: left === null ? undefined : `${duration(left)} left`,
    };
  }
  if (where.type === 'base' && game.base.traineeId === humanId)
    return { tone: 'building', title: 'Training', detail: undefined };
  if (where.type === 'base' && game.base.crafting?.crafterId === humanId) {
    const left = craftingTurnsLeft(game);
    return {
      tone: 'building',
      title: `Crafting ${ITEMS[game.base.crafting.item].name}`,
      detail: left === null ? undefined : `${duration(left)} left`,
    };
  }
  if (where.type === 'base' && game.base.cooking?.cookId === humanId)
    return { tone: 'building', title: 'Cooking', detail: 'Meal ready at end of turn' };
  if (where.type !== 'assigned' && activityOf(game, humanId) === 'idle') {
    // Only an order to rest restores stamina; idle does nothing.
    return {
      tone: resting ? 'resting' : where.type, // its own colour, so it stands out from idle
      title,
      detail: detail ? `${detail} · ${resting ? 'resting' : 'idle'}` : resting ? 'Resting' : 'Idle',
    };
  }
  return { tone: where.type, title, detail };
}
