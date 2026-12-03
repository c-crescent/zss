import { FACILITIES, ITEMS } from '@/content';
import {
  activityOf,
  constructionBy,
  constructionTurnsLeft,
  craftingTurnsLeft,
  whereabouts,
  type HumanId,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { whereaboutsText } from '../../whereaboutsText';

// Full class names so Tailwind can find them.
const TONE = {
  base: 'bg-raised text-muted',
  assigned: 'bg-warn/15 text-warn',
  mission: 'bg-accent/15 text-accent',
  building: 'bg-success/15 text-success',
  resting: 'bg-rest/15 text-rest',
} as const;

/** Where a survivor is: at base (maybe building), assigned this turn, or out on a mission. */
export function SurvivorStatus({ humanId }: { humanId: HumanId }) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const resting = useGameStore((s) => s.rests.includes(humanId));
  const where = whereabouts(game, orders, humanId);
  const building = where.type === 'base' ? constructionBy(game, humanId) : undefined;

  let tone: keyof typeof TONE = where.type;
  let { title, detail } = whereaboutsText(where, game.base.name);
  if (building) {
    const left = constructionTurnsLeft(game, building);
    tone = 'building';
    const verb = building.repair ? 'Repairing' : building.demolish ? 'Demolishing' : 'Building';
    title = `${verb} ${FACILITIES[building.facility].name}`;
    detail = left === null ? undefined : `${duration(left)} left`;
  } else if (where.type === 'base' && game.base.traineeId === humanId) {
    tone = 'building';
    title = 'Training';
    detail = undefined;
  } else if (where.type === 'base' && game.base.crafting?.crafterId === humanId) {
    const left = craftingTurnsLeft(game);
    tone = 'building';
    title = `Crafting ${ITEMS[game.base.crafting.item].name}`;
    detail = left === null ? undefined : `${duration(left)} left`;
  } else if (where.type === 'base' && game.base.cooking?.cookId === humanId) {
    tone = 'building';
    title = 'Cooking';
    detail = 'Meal ready at end of turn';
  } else if (where.type !== 'assigned' && activityOf(game, humanId) === 'idle') {
    // Only an order to rest restores stamina and eases stress; idle does nothing.
    const doing = resting ? 'resting' : 'idle';
    if (resting) tone = 'resting'; // its own colour, so it stands out from idle
    detail = detail ? `${detail} · ${doing}` : resting ? 'Resting' : 'Idle';
  }

  return (
    <p
      className={`inline-flex flex-wrap items-baseline gap-x-1.5 rounded px-2 py-0.5 text-xs ${TONE[tone]}`}
      data-testid="survivor-status"
    >
      <span className="font-medium">{title}</span>
      {detail && <span className="opacity-80">· {detail}</span>}
    </p>
  );
}
