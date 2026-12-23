import { itemDef, type ItemId } from '@/content';
import {
  amputate,
  amputationPlan,
  applyMedicine,
  canAmputate,
  canApplyMedicine,
  canTakeFromBase,
  cleanApplies,
  takeFromBase,
  type HumanId,
} from '..';
import type { GameState } from '../state';

/**
 * Treating a bite, for the styles that do (`BotConfig.treat`): a Serum if
 * there is one, else Antiseptic while the wound can be cleaned, else the
 * knife (always at a Clinic; elsewhere only at better than even odds), and
 * Antibiotics to hold off what none of those stopped.
 */

const find = (game: GameState, id: HumanId) => game.humans.find((h) => h.id === id);

/** Uses one medicine passing `test` on `id`: their own, else one from base storage if they are there. */
function dose(start: GameState, id: HumanId, test: (item: ItemId) => boolean): GameState {
  let game = start;
  const own = () => find(game, id)?.inventory.findIndex((s) => test(s.item)) ?? -1;
  if (own() < 0) {
    const index = game.baseInventory.findIndex((s) => test(s.item));
    if (index < 0 || canTakeFromBase(game, index, id, 1)) return start;
    game = takeFromBase(game, index, id, 1);
  }
  const at = own();
  return at < 0 || canApplyMedicine(game, id, at) ? start : applyMedicine(game, id, at);
}

const is = (flag: 'curesInfection' | 'cleansWounds' | 'treatsInfection') => (item: ItemId) => {
  const def = itemDef(item);
  return def.category === 'medicine' && def[flag] === true;
};

/** Does what can be done for everyone bitten. */
export function treatBites(start: GameState): GameState {
  let game = start;
  for (const { id } of start.humans) {
    const bitten = () => find(game, id)?.infection;
    if (!bitten()) continue;
    game = dose(game, id, is('curesInfection'));
    const patient = find(game, id);
    if (patient && cleanApplies(game, patient)) game = dose(game, id, is('cleansWounds'));
    if (!bitten()) continue;
    const plan = amputationPlan(game, id);
    const safe = plan?.kind === 'clinic' || (plan?.chance?.result ?? 0) >= 50;
    if (safe && !canAmputate(game, id)) game = amputate(game, id);
    if (bitten()?.suppressedFor === 0) game = dose(game, id, is('treatsInfection'));
  }
  return game;
}
