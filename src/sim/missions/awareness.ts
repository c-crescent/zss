import { COMBAT_RULES, ITEM_RULES, ITEMS, SCOUT_RULES, WEATHER_RULES } from '@/content';
import { skillValue } from '../humans';
import type { Location } from '../locations';
import { addLog } from '../log';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { isWeather } from '../weather';
import type { Mission } from './mission';

/**
 * A scout's Awareness (numbers in SCOUT_RULES, src/content/missions.ts). When
 * a scouting mission finishes, the scout rolls a d100 against their Awareness
 * score; on a success, one random item at the location (never a vehicle) has
 * one more in its stack, and they roll again. Each further success in a row
 * adds 1 more to that same stack, up to SCOUT_RULES.maxSuccesses in a row;
 * the first miss stops it. A stack never goes above ITEM_RULES.stack.max.
 *
 * The rolls come from their own stream (`awareness/<mission id>`), so they
 * never move the turn stream.
 */
export function scoutNoticesMore(draft: GameState, mission: Mission, location: Location): void {
  const scout = draft.humans.find((h) => mission.humanIds.includes(h.id));
  if (!scout) return;
  const items = location.hidden.items;
  const candidates = items
    .map((stack, index) => ({ stack, index }))
    .filter(
      ({ stack }) =>
        ITEMS[stack.item].category !== 'vehicle' && stack.quantity < ITEM_RULES.stack.max,
    );
  if (candidates.length === 0) return;

  const rng = createRng(deriveSeed(draft.seed, `${STREAMS.awareness}/${mission.id}`));
  // Fog hides things: the scout rolls with half their Awareness.
  const score = Math.floor(
    skillValue(scout, SCOUT_RULES.skill) *
      (isWeather(draft, 'fog') ? WEATHER_RULES.fogAwarenessFactor : 1),
  );
  let found = 0;
  while (found < SCOUT_RULES.maxSuccesses && rng.int(1, COMBAT_RULES.dieSides) <= score) found++;
  if (found === 0) return;

  const picked = rng.pick(candidates);
  const stack = items[picked.index];
  if (!stack) return;
  const extra = Math.min(found, ITEM_RULES.stack.max - stack.quantity);
  stack.quantity += extra;
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    locationId: location.id,
    message: `${scout.info.firstName}'s sharp eyes spotted more than expected at ${location.name}: +${extra} ${ITEMS[stack.item].name}.`,
  });
}
