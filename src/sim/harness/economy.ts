import { ITEMS, itemDef, type ItemId } from '@/content';
import {
  applySkillItem,
  canApplySkillItem,
  canStartCooking,
  canStartCrafting,
  canTakeFromBase,
  canTrade,
  canTrain,
  craftableItems,
  hasKitchen,
  hasWorkshop,
  humansAtBase,
  isIngredient,
  maxStamina,
  setTrainee,
  skillValue,
  startCooking,
  recipeFor,
  startCrafting,
  takeFromBase,
  trade,
  tradeTotals,
  type Human,
  type InventoryStack,
  type PayLine,
  type TradeLine,
} from '..';
import type { GameState } from '../state';
import { step, type FeatureSwitches } from './features';

/**
 * What the bots with `BotConfig.economy` do with the base economy: skill items, caravan
 * trading, cooking, crafting and training. All through the player's actions.
 */

const damageOf = (item: ItemId): number => {
  const def = ITEMS[item];
  return def.category === 'weapon' ? def.damage : 0;
};

/** A survivor at the base with nothing else to do. */
function freeAtBase(game: GameState): Human[] {
  return humansAtBase(game).filter(
    (h) =>
      !game.base.construction.some((c) => c.builderId === h.id) &&
      h.id !== game.base.traineeId &&
      h.id !== game.base.crafting?.crafterId &&
      h.id !== game.base.cooking?.cookId,
  );
}

const best = (humans: Human[], skill: Parameters<typeof skillValue>[1]): Human | undefined =>
  [...humans].sort((a, b) => skillValue(b, skill) - skillValue(a, skill))[0];

/** Studies every skill item the survivors at the base carry. */
function study(start: GameState): GameState {
  let game = start;
  for (const h of humansAtBase(game)) {
    const stacks = game.humans.find((x) => x.id === h.id)?.inventory ?? [];
    for (let i = stacks.length - 1; i >= 0; i--) {
      if (!canApplySkillItem(game, h.id, i)) game = applySkillItem(game, h.id, i);
    }
  }
  return game;
}

/** Hands a better weapon from base storage to anyone whose best is worse. */
function armUp(start: GameState): GameState {
  let game = start;
  for (const h of humansAtBase(game)) {
    const mine = Math.max(0, ...h.inventory.map((s) => damageOf(s.item)));
    const index = game.baseInventory.findIndex((s) => damageOf(s.item) > mine);
    if (index >= 0 && !canTakeFromBase(game, index, h.id, 1)) {
      game = takeFromBase(game, index, h.id, 1);
    }
  }
  return game;
}

/** What the base can part with, as pay lines: spare weapons and vehicles, and surplus medicine and parts. */
function spare(game: GameState, keepVehicles: number): PayLine[] {
  const lines: PayLine[] = [];
  let vehicles = game.humans
    .flatMap((h) => h.inventory)
    .filter((s) => ITEMS[s.item].category === 'vehicle').length;
  game.baseInventory.forEach((s, index) => {
    const def = ITEMS[s.item];
    let quantity = 0;
    if (def.category === 'weapon') quantity = s.quantity;
    else if (def.category === 'vehicle') {
      quantity = Math.max(0, s.quantity - Math.max(0, keepVehicles - vehicles));
      vehicles += s.quantity;
    } else if (def.category === 'medicine') quantity = Math.max(0, s.quantity - 8);
    else if (def.category === 'material' && s.item !== 'wood')
      quantity = Math.max(0, s.quantity - 30);
    if (quantity > 0) lines.push({ from: 'base', index, quantity });
  });
  return lines;
}

/** How much the bot wants a caravan stack (0 = not at all), and the most it would buy. */
function want(stack: InventoryStack, game: GameState): { score: number; most: number } {
  const def = ITEMS[stack.item];
  if (stack.item === 'wood') return { score: 10, most: 40 };
  if (def.category === 'consumable' && 'repairs' in def) return { score: 8, most: 4 };
  if (def.category === 'medicine') return { score: 6, most: 4 };
  if (def.category === 'weapon') {
    const mine = Math.max(
      0,
      ...game.humans.flatMap((h) => h.inventory.map((s) => damageOf(s.item))),
    );
    return { score: def.damage > mine ? 9 : 0, most: 1 };
  }
  if (def.category === 'material') return { score: 4, most: 20 };
  return { score: 0, most: 0 };
}

/** One deal with the caravan, if the surplus buys anything wanted. */
function dealWithCaravan(game: GameState, keepVehicles: number): GameState {
  const caravan = game.caravan;
  if (!caravan) return game;
  const pay = spare(game, keepVehicles);
  const budget = pay.reduce((sum, l) => {
    const stack = game.baseInventory[l.index];
    return sum + (stack ? ITEMS[stack.item].value * l.quantity : 0);
  }, 0);
  if (budget <= 0) return game;
  const buy: TradeLine[] = [];
  const picks = caravan.stock
    .map((stack, index) => ({ index, stack, ...want(stack, game) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const { index, stack, most } of picks) {
    for (let q = Math.min(most, stack.quantity); q >= 1; q--) {
      const trial = [...buy, { index, quantity: q }];
      if (tradeTotals(game, { buy: trial, pay }).buy <= budget) {
        buy.push({ index, quantity: q });
        break;
      }
    }
  }
  const offer = { buy, pay };
  return canTrade(game, offer) === null ? trade(game, offer) : game;
}

/** Starts a meal from the commonest base ingredients, if there are plenty. */
function cook(game: GameState): GameState {
  if (!hasKitchen(game) || game.base.cooking) return game;
  const stock = game.baseInventory.filter((s) => isIngredient(s.item));
  if (stock.reduce((sum, s) => sum + s.quantity, 0) < 8) return game;
  const cooks = freeAtBase(game);
  const cook = best(cooks, 'cooking');
  const top = [...stock].sort((a, b) => b.quantity - a.quantity)[0];
  if (!cook || !top) return game;
  const ingredients = top.quantity >= 2 ? [top.item, top.item] : [top.item];
  return canStartCooking(game, cook.id, ingredients) === null
    ? startCooking(game, cook.id, ingredients)
    : game;
}

/** The weapon that turns parts into the most caravan money per turn of work, or undefined. */
function bestToSell(game: GameState, crafter: Human): ItemId | undefined {
  const worth = (item: ItemId) => ITEMS[item].value / (recipeFor(item)?.turns ?? 1);
  return craftableItems()
    .filter((item) => damageOf(item) > 0 && canStartCrafting(game, crafter.id, item) === null)
    .sort((a, b) => worth(b) - worth(a))[0];
}

/**
 * Crafts a repair supply the group is short of, else a weapon better than
 * someone's worst; with `toSell`, else the weapon a caravan pays best for.
 */
function craft(game: GameState, toSell: boolean): GameState {
  if (!hasWorkshop(game) || game.base.crafting) return game;
  const crafter = best(freeAtBase(game), 'engineering');
  if (!crafter) return game;
  const options = craftableItems();
  const all = [...game.baseInventory, ...game.humans.flatMap((h) => h.inventory)];
  const supplyShort = options.find((item) => {
    const def = itemDef(item);
    return (
      def.category === 'consumable' &&
      'repairs' in def &&
      def.repairs.target !== 'vehicle' &&
      all.filter((s) => s.item === item).reduce((n, s) => n + s.quantity, 0) < 2 &&
      canStartCrafting(game, crafter.id, item) === null
    );
  });
  if (supplyShort) return startCrafting(game, crafter.id, supplyShort);
  const worst = Math.min(
    ...game.humans.map((h) => Math.max(0, ...h.inventory.map((s) => damageOf(s.item)))),
  );
  const better = options
    .filter((item) => damageOf(item) > worst && canStartCrafting(game, crafter.id, item) === null)
    .sort((a, b) => damageOf(b) - damageOf(a))[0];
  const weapon = better ?? (toSell ? bestToSell(game, crafter) : undefined);
  return weapon ? startCrafting(game, crafter.id, weapon) : game;
}

/** Puts one rested survivor to training, when the group is big enough to spare them. */
export function keepTraining(start: GameState): GameState {
  let game = start;
  // Training costs 15 stamina a turn and a rest order does nothing to a trainee,
  // so one who is worn down is taken off until they've recovered.
  const current = game.humans.find((h) => h.id === game.base.traineeId);
  if (current && current.stats.stamina < maxStamina(current) * 0.5) {
    game = setTrainee(game, null);
  } else if (current) return game;
  if (game.humans.length < 3) return game;
  const pick = freeAtBase(game).find(
    (h) => h.stats.stamina >= maxStamina(h) * 0.8 && canTrain(game, h.id) === null,
  );
  return pick ? setTrainee(game, pick.id) : game;
}

/** The base economy for one turn. */
export function keepEconomy(
  start: GameState,
  keepVehicles = 1,
  sw?: FeatureSwitches,
  craftsToSell = false,
): GameState {
  let game = step(sw, 'study', start, study);
  game = step(sw, 'trade', game, (g) => dealWithCaravan(g, keepVehicles));
  game = step(sw, 'armUp', game, armUp);
  game = step(sw, 'cook', game, cook);
  game = step(sw, 'craft', game, (g) => craft(g, craftsToSell));
  game = step(sw, 'train', game, keepTraining);
  return game;
}
