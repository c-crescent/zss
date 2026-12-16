import { EVENT_KINDS, FACILITIES } from '@/content';
import { builderOf, constructionTurnsLeft, upcomingEvents, type GameState } from '@/sim';
import { duration } from '../../format';

/** What most needs knowing about the base, in a few words, worst first; `alert` when a horde or raiders are on the way. */
export function baseNews(game: GameState): { text: string; alert: boolean; waiting: boolean } {
  const threat = upcomingEvents(game).find((e) => e.kind !== 'caravan');
  const news = (text: string, alert = false, waiting = false) => ({ text, alert, waiting });
  if (threat) {
    const turns = threat.turn - game.turnsElapsed;
    return news(`${EVENT_KINDS[threat.kind].name} in ${duration(turns)}`, true);
  }
  if (game.radioRecruit) return news('Someone is at the gate', false, true);
  if (game.caravan) return news('A caravan is here', false, true);
  const paused = game.base.construction.find((c) => !builderOf(game, c));
  if (paused) return news(`${FACILITIES[paused.facility].name} needs a builder`, false, true);
  const [work] = game.base.construction;
  if (work) {
    const left = constructionTurnsLeft(game, work);
    return news(`${FACILITIES[work.facility].name}${left === null ? '' : `: ${duration(left)}`}`);
  }
  return news('All quiet');
}
