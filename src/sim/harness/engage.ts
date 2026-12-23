import { ITEMS, itemDef, type ItemId } from '@/content';
import {
  acceptRadioRecruit,
  applySkillItem,
  canAcceptRadioRecruit,
  canApplySkillItem,
  canFillNeed,
  canFuelGenerator,
  canRepair,
  canTakeFromBase,
  fillNeed,
  fuelGenerator,
  generatorStatus,
  humansAtBase,
  repairTarget,
  repairWeapon,
  setGeneratorOn,
  skillTaught,
  skillValue,
  statMax,
  takeFromBase,
  turnsPerFuel,
  usableVehicle,
  type Human,
  type HumanId,
} from '..';
import type { GameState } from '../state';
import { step, type FeatureSwitches } from './features';

/**
 * The parts of the game a careful player uses that the plain routine
 * (core.ts) skips, so every starting package is put to work and compared
 * fairly (docs/balance.md, Starting packages). `BotConfig.engage` turns it
 * on, for every style but the Balanced one, and each style's `skip` leaves
 * out what isn't its own. All of it goes through the player's own actions:
 *   - power: feeds the Generator Gas Cans and keeps it switched on;
 *   - vehicles: takes a car from storage for each party and refuels it;
 *   - supplies: fits weapons from base storage with repair supplies, and
 *     studies the skill items lying in storage;
 *   - health: uses medicine on the hurt at the base (the Clinic's bonus);
 *   - radio: takes in a survivor who answered the Watchtower's call.
 */

const human = (game: GameState, id: HumanId): Human | undefined =>
  game.humans.find((h) => h.id === id);

/** The index of the first base stack satisfying `test`, or -1. */
const baseIndex = (game: GameState, test: (item: ItemId) => boolean): number =>
  game.baseInventory.findIndex((s) => test(s.item));

/** Feeds the Generator when its fuel is low and keeps it on, so the Kitchen, Watchtower radio and showers work. */
export function keepPower(start: GameState): GameState {
  let game = start;
  if (generatorStatus(game) === 'none') return game;
  game = setGeneratorOn(game, true);
  // Top up when under two days of running, so a storm or a missed turn never leaves it dry.
  while (game.base.generator.fuelTurns < 2 * turnsPerFuel(game) && !canFuelGenerator(game)) {
    game = fuelGenerator(game);
  }
  return game;
}

/** Whether `item` from storage would mend a weapon `h` carries that is at most `share` of its durability. */
function mendsWorn(h: Human, item: ItemId, share: number): boolean {
  const probe = [...h.inventory, { item, quantity: 1 }];
  const at = repairTarget({ inventory: probe }, probe.length - 1);
  const stack = at === null ? undefined : probe[at];
  const def = stack ? itemDef(stack.item) : null;
  return (
    !!stack &&
    !!def &&
    def.category === 'weapon' &&
    (stack.durability ?? def.durability) <= def.durability * share
  );
}

/** Mends worn weapons of survivors at the base with repair supplies from base storage. */
export function mendFromStorage(start: GameState): GameState {
  let game = start;
  for (const h of humansAtBase(game)) {
    for (let guard = 0; guard < 4; guard++) {
      const now = human(game, h.id);
      const index = baseIndex(game, (item) => {
        const def = itemDef(item);
        return (
          now !== undefined &&
          def.category === 'consumable' &&
          def.repairs !== undefined &&
          def.repairs.target !== 'vehicle' &&
          mendsWorn(now, item, 0.6)
        );
      });
      if (!now || index < 0 || canTakeFromBase(game, index, h.id, 1)) break;
      const item = game.baseInventory[index]?.item;
      game = takeFromBase(game, index, h.id, 1);
      const at = human(game, h.id)?.inventory.findIndex((s) => s.item === item) ?? -1;
      if (at < 0 || canRepair(game, h.id, at)) break;
      game = repairWeapon(game, h.id, at);
    }
  }
  return game;
}

/** Hands each skill item in base storage to the survivor at the base who is weakest at it, and studies it. */
export function studyStoredSkillItems(start: GameState): GameState {
  let game = start;
  for (let guard = 0; guard < 40; guard++) {
    const index = baseIndex(game, (item) => skillTaught(item) !== null);
    const item = game.baseInventory[index]?.item;
    const skill = item ? skillTaught(item) : null;
    if (index < 0 || !item || !skill) return game;
    const weakest = [...humansAtBase(game)].sort(
      (a, b) => skillValue(a, skill) - skillValue(b, skill),
    )[0];
    if (!weakest || canTakeFromBase(game, index, weakest.id, 1)) return game;
    game = takeFromBase(game, index, weakest.id, 1);
    const at = human(game, weakest.id)?.inventory.findIndex((s) => s.item === item) ?? -1;
    if (at < 0 || canApplySkillItem(game, weakest.id, at)) return game;
    game = applySkillItem(game, weakest.id, at);
  }
  return game;
}

/** Uses medicine on survivors at the base who are under 60% health, which is where the Clinic pays off. */
export function healAtBase(start: GameState): GameState {
  let game = start;
  for (const h of humansAtBase(game)) {
    if (h.stats.health < statMax(h, 'health') * 0.6 && !canFillNeed(game, h.id, 'health')) {
      game = fillNeed(game, h.id, 'health');
    }
  }
  return game;
}

/** Takes in whoever answered the radio, if there is room. */
export function takeRadioRecruit(game: GameState): GameState {
  return canAcceptRadioRecruit(game) === null ? acceptRadioRecruit(game) : game;
}

/** A car under this durability is refuelled before a trip (a round trip of 4 turns for a party of 3 wears about 12). */
const REFUEL_BELOW = 30;

/**
 * Gives a party a car from base storage (the sturdiest) if none of them has a
 * usable one, and tops it up with Gas Cans while it is under `REFUEL_BELOW`
 * durability and the base has any. A driven leg takes half the turns.
 */
export function equipParty(start: GameState, partyIds: readonly HumanId[]): GameState {
  let game = start;
  const party = partyIds.flatMap((id) => human(game, id) ?? []);
  if (party.length === 0) return game;
  let driver = party.find((h) => usableVehicle(h));
  if (!driver) {
    const index = game.baseInventory
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => ITEMS[s.item].category === 'vehicle' && (s.durability ?? 1) > 0)
      .sort((a, b) => (b.s.durability ?? 0) - (a.s.durability ?? 0))[0]?.i;
    const carrier = party[0];
    if (index === undefined || !carrier || canTakeFromBase(game, index, carrier.id, 1)) {
      return game;
    }
    game = takeFromBase(game, index, carrier.id, 1);
    driver = human(game, carrier.id);
  }
  for (let guard = 0; guard < 3 && driver; guard++) {
    const car = usableVehicle(human(game, driver.id) ?? driver);
    if (car && (car.durability ?? Infinity) >= REFUEL_BELOW) break;
    const index = baseIndex(game, (item) => item === 'gasCan');
    if (index < 0 || canTakeFromBase(game, index, driver.id, 1)) break;
    game = takeFromBase(game, index, driver.id, 1);
    const at = human(game, driver.id)?.inventory.findIndex((s) => s.item === 'gasCan') ?? -1;
    if (at < 0 || canRepair(game, driver.id, at)) break;
    game = repairWeapon(game, driver.id, at);
  }
  return game;
}

/** Everything the engaged style does at the base each turn, after the plain routine. */
export function keepEngaged(start: GameState, sw?: FeatureSwitches): GameState {
  let game = step(sw, 'power', start, keepPower);
  game = step(sw, 'mend', game, mendFromStorage);
  game = step(sw, 'studyStored', game, studyStoredSkillItems);
  game = step(sw, 'heal', game, healAtBase);
  return step(sw, 'radio', game, takeRadioRecruit);
}
