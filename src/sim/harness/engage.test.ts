import { itemDef, type ItemId } from '@/content';
import { addItem, countItem, humansAtBase, skillValue, usableVehicle } from '..';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import {
  equipParty,
  healAtBase,
  keepEngaged,
  keepPower,
  studyStoredSkillItems,
  mendFromStorage,
} from './engage';

/** Each thing the engaged bot does that the plain routine doesn't, on a small state. */

const withBaseItem = (game: GameState, item: ItemId, quantity = 1): GameState => ({
  ...game,
  baseInventory: addItem(game.baseInventory, item, quantity, 0),
});

describe('engaged bot', () => {
  it('feeds the Generator and keeps it switched on', () => {
    const game = newGame('ENGAGE-LAB', undefined, 'labSite');
    expect(game.base.generator.fuelTurns).toBe(0);
    const fed = keepPower(game);
    expect(fed.base.generator.fuelTurns).toBeGreaterThan(0);
    expect(countItem(fed.baseInventory, 'gasCan')).toBeLessThan(10);
    // With the switch off, it goes back on.
    const off = keepPower({
      ...game,
      base: { ...game.base, generator: { on: false, fuelTurns: 0 } },
    });
    expect(off.base.generator.on).toBe(true);
    // No Generator, nothing happens.
    const none = newGame('ENGAGE-NONE', undefined, 'chef');
    expect(keepPower(none)).toBe(none);
  });

  it('gives a party the car from base storage, and a Gas Can when it is nearly spent', () => {
    const game = newGame('ENGAGE-SCOUT', undefined, 'scout');
    const cars = (g: GameState) =>
      g.baseInventory.filter((s) => itemDef(s.item).category === 'vehicle').length;
    expect(cars(game)).toBe(2);
    const ids = game.humans.map((h) => h.id);
    const equipped = equipParty(game, ids);
    // One car goes with the party (not one each); the other waits for the next.
    expect(equipped.humans.filter((h) => usableVehicle(h)).length).toBe(1);
    expect(cars(equipped)).toBe(1);

    // A worn car is topped up from the base's Gas Cans.
    const worn = {
      ...game,
      baseInventory: game.baseInventory.map((s) =>
        itemDef(s.item).category === 'vehicle' ? { ...s, durability: 10 } : s,
      ),
    };
    const refuelled = equipParty(worn, ids);
    const driver = refuelled.humans.find((h) => usableVehicle(h));
    expect(driver && usableVehicle(driver)?.durability).toBeGreaterThan(10);
    expect(countItem(refuelled.baseInventory, 'gasCan')).toBeLessThan(
      countItem(worn.baseInventory, 'gasCan'),
    );
  });

  it('mends a worn weapon with repair supplies from base storage', () => {
    const game = newGame('ENGAGE-REPAIR', undefined, 'fortress');
    const at = humansAtBase(game)[0];
    const gun = at?.inventory.find((s) => s.equipped);
    const def = gun ? itemDef(gun.item) : null;
    if (!at || !gun || def?.category !== 'weapon') throw new Error('expected an equipped weapon');
    const supply = { melee: 'whetstone', ranged: 'projectiles', firearm: 'ammo' }[
      def.weaponType
    ] as ItemId;
    const worn: GameState = {
      ...withBaseItem(game, supply, 2),
      humans: game.humans.map((h) =>
        h.id === at.id
          ? { ...h, inventory: h.inventory.map((s) => (s.equipped ? { ...s, durability: 1 } : s)) }
          : h,
      ),
    };
    const mended = mendFromStorage(worn);
    const after = mended.humans.find((h) => h.id === at.id)?.inventory.find((s) => s.equipped);
    expect(after?.durability).toBeGreaterThan(1);
    expect(countItem(mended.baseInventory, supply)).toBeLessThan(
      countItem(worn.baseInventory, supply),
    );
    // A weapon in good shape is left alone.
    const fine = withBaseItem(game, supply, 2);
    expect(mendFromStorage(fine).baseInventory).toEqual(fine.baseInventory);
  });

  it('studies skill items lying in base storage', () => {
    const game = withBaseItem(newGame('ENGAGE-STUDY', undefined, 'chef'), 'cookbook', 2);
    const before = Math.min(...humansAtBase(game).map((h) => skillValue(h, 'cooking')));
    const studied = studyStoredSkillItems(game);
    expect(countItem(studied.baseInventory, 'cookbook')).toBe(0);
    const total = (g: GameState) =>
      humansAtBase(g).reduce((n, h) => n + skillValue(h, 'cooking'), 0);
    expect(total(studied)).toBeGreaterThan(total(game));
    expect(
      Math.min(...humansAtBase(studied).map((h) => skillValue(h, 'cooking'))),
    ).toBeGreaterThanOrEqual(before);
  });

  it('uses medicine on the hurt at the base', () => {
    const base = withBaseItem(newGame('ENGAGE-HEAL', undefined, 'wilderness'), 'bandages', 3);
    const hurt: GameState = {
      ...base,
      humans: base.humans.map((h, i) => (i === 0 ? { ...h, stats: { ...h.stats, health: 1 } } : h)),
    };
    const healed = healAtBase(hurt);
    expect(healed.humans[0]?.stats.health).toBeGreaterThan(1);
  });

  it('plays a whole turn of it without breaking a run', () => {
    let game = newGame('ENGAGE-RUN', undefined, 'labSite');
    for (let t = 0; t < 5; t++) game = keepEngaged(game);
    expect(game.humans.length).toBeGreaterThan(0);
  });
});
