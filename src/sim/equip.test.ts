import { addItem, addStack, ensureEquipped, equippedWeapon, type Human } from './humans';
import { canEquipWeapon, equipWeapon } from './equip';
import { newGame } from './newGame';
import type { GameState } from './state';
import { takeFromBase, transferStack } from './transfer';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
const withInventory = (inventory: Human['inventory']): GameState => {
  const game = newGame('EQUIP');
  return {
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, inventory } : h)),
  };
};

describe('equipping by hand', () => {
  it('equips the chosen weapon, and only that one', () => {
    const game = withInventory(ensureEquipped(addItem(addItem([], 'pistol'), 'crowbar')));
    expect(equippedWeapon(h1(game))?.item).toBe('pistol');
    const crowbar = h1(game).inventory.findIndex((s) => s.item === 'crowbar');
    const next = equipWeapon(game, 'h1', crowbar);
    expect(equippedWeapon(h1(next))?.item).toBe('crowbar');
    expect(h1(next).inventory.filter((s) => s.equipped)).toHaveLength(1);
  });

  it('refuses broken weapons, non-weapons and the one already equipped', () => {
    const game = withInventory(
      ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 20 },
        { item: 'pistol', quantity: 1, durability: 0 },
        { item: 'cookbook', quantity: 1 },
      ]),
    );
    expect(canEquipWeapon(game, 'h1', 0)).toMatch(/Already equipped/);
    expect(canEquipWeapon(game, 'h1', 1)).toMatch(/broken/);
    expect(canEquipWeapon(game, 'h1', 2)).toMatch(/isn’t a weapon/);
  });
});

describe('receiving and putting down weapons', () => {
  it('equips the first weapon a survivor takes from the base, not later ones', () => {
    let game = withInventory([]); // h1 empty-handed
    game = {
      ...game,
      baseInventory: addStack(addItem([], 'crowbar'), {
        item: 'pistol',
        quantity: 1,
        durability: 80,
      }),
    };
    game = takeFromBase(game, 0, 'h1', 1); // crowbar
    expect(equippedWeapon(h1(game))?.item).toBe('crowbar');
    game = takeFromBase(game, 0, 'h1', 1); // pistol: crowbar stays equipped
    expect(equippedWeapon(h1(game))?.item).toBe('crowbar');
  });

  it('equips the next weapon when the equipped one is put down, which arrives unequipped', () => {
    const game = withInventory(ensureEquipped(addItem(addItem([], 'pistol'), 'crowbar')));
    const pistol = h1(game).inventory.findIndex((s) => s.item === 'pistol');
    const next = transferStack(game, 'h1', pistol, 1);
    expect(equippedWeapon(h1(next))?.item).toBe('crowbar');
    expect(next.baseInventory.some((s) => s.equipped)).toBe(false);
  });
});
