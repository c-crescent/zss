import { addItem, countItem, type Human, type InventoryStack } from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';
import { canStoreAll, canStoreItems, carriedAtBase, storeAll, storeItems } from './transfer';
import { resolveTurn } from './turn';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
/** A run where h1 carries `inventory` and the base stores `base`. */
function setup(inventory: InventoryStack[], base: InventoryStack[] = []): GameState {
  const game = newGame('STORE');
  return {
    ...game,
    baseInventory: base,
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, inventory } : h)),
  };
}

describe('storing materials at base', () => {
  it('moves every material into storage and leaves everything else', () => {
    const g = setup(
      addItem(addItem(addItem([], 'wood', 3), 'components', 2), 'cookbook'),
      addItem([], 'wood', 4),
    );
    const next = storeItems(g, 'h1', 'material');
    expect(h1(next).inventory.map((s) => s.item)).toEqual(['cookbook']);
    expect(countItem(next.baseInventory, 'wood')).toBe(7);
    expect(countItem(next.baseInventory, 'components')).toBe(2);
  });

  it('only works at the base', () => {
    const g = setup(addItem([], 'wood', 3));
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(canStoreItems(away, 'h1', 'material')).toBe('Only at the base.');
    expect(storeItems(away, 'h1', 'material')).toBe(away);
  });

  it('needs something to store', () => {
    const g = setup(addItem([], 'cookbook'));
    expect(canStoreItems(g, 'h1', 'material')).toMatch(/has no materials/);
  });

  it('overflows into a new storage stack past 99', () => {
    const g = setup(addItem([], 'components', 10), addItem([], 'components', 95));
    const next = storeItems(g, 'h1', 'material');
    expect(
      next.baseInventory.filter((s) => s.item === 'components').map((s) => s.quantity),
    ).toEqual([99, 6]);
  });
});

describe('storing everyone’s materials at base', () => {
  const two = (): GameState => {
    const g = setup(addItem(addItem([], 'wood', 3), 'cookbook'));
    return {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h2' ? { ...h, inventory: addItem([], 'components', 2) } : h,
      ),
    };
  };

  it('collects from every survivor at the base', () => {
    const next = storeAll(two(), 'material');
    expect(countItem(next.baseInventory, 'wood')).toBe(3);
    expect(countItem(next.baseInventory, 'components')).toBe(2);
    expect(next.humans.every((h) => !h.inventory.some((s) => s.item === 'wood'))).toBe(true);
    expect(h1(next).inventory.map((s) => s.item)).toEqual(['cookbook']);
  });

  it('leaves survivors who are away alone', () => {
    const g = two();
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h2'] },
    ]);
    const next = storeAll(away, 'material');
    expect(countItem(next.baseInventory, 'wood')).toBe(3);
    expect(countItem(next.baseInventory, 'components')).toBe(0);
  });

  it('is refused when nobody at the base carries materials', () => {
    const g = setup(addItem([], 'cookbook'));
    expect(canStoreAll(g, 'material')).toMatch(/Nobody at the base/);
    expect(storeAll(g, 'material')).toBe(g);
  });
});

/** Takes away every survivor's starting kit, keeping h1's inventory as set up. */
const bare = (g: GameState): GameState => ({
  ...g,
  humans: g.humans.map((h) => (h.id === 'h1' ? h : { ...h, inventory: [] })),
});

describe('storing by category, or everything', () => {
  const kit = (): GameState => {
    const g = setup(
      addItem(
        addItem(addItem(addItem([], 'wood', 3), 'cannedBeans', 2), 'bandages', 1),
        'baseballBat',
        1,
      ),
    );
    // Everyone else starts with their own kit: clear it so only these items count.
    return {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h2'
          ? { ...h, inventory: addItem(addItem([], 'cannedBeans', 4), 'cookbook', 1) }
          : h.id === 'h1'
            ? h
            : { ...h, inventory: [] },
      ),
    };
  };
  const items = (g: GameState, id: string) =>
    (g.humans.find((h) => h.id === id) as Human).inventory.map((s) => s.item);

  it('moves only the chosen category, from everyone at the base', () => {
    const next = storeAll(kit(), 'food');
    expect(countItem(next.baseInventory, 'cannedBeans')).toBe(6);
    expect(items(next, 'h1')).toEqual(['wood', 'bandages', 'baseballBat']);
    expect(items(next, 'h2')).toEqual(['cookbook']);
    expect(countItem(next.baseInventory, 'wood')).toBe(0);
  });

  it('moves weapons, and then the survivor holds none', () => {
    const next = storeAll(kit(), 'weapon');
    expect(items(next, 'h1')).not.toContain('baseballBat');
    expect(countItem(next.baseInventory, 'baseballBat')).toBe(1);
    // The stored weapon is unequipped.
    expect(next.baseInventory.find((s) => s.item === 'baseballBat')?.equipped).toBeUndefined();
  });

  it('moves everything at once with "all"', () => {
    const next = storeAll(kit(), 'all');
    for (const id of ['h1', 'h2', 'h3']) expect(items(next, id)).toEqual([]);
    expect(countItem(next.baseInventory, 'wood')).toBe(3);
    expect(countItem(next.baseInventory, 'cannedBeans')).toBe(6);
    expect(countItem(next.baseInventory, 'bandages')).toBe(1);
    expect(countItem(next.baseInventory, 'cookbook')).toBe(1);
    expect(countItem(next.baseInventory, 'baseballBat')).toBe(1);
  });

  it('counts what could be stored, leaving out survivors who are away', () => {
    const g = kit();
    expect(carriedAtBase(g, 'food')).toBe(6);
    expect(carriedAtBase(g, 'all')).toBe(3 + 2 + 1 + 1 + 4 + 1);
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h2'] },
    ]);
    expect(carriedAtBase(away, 'food')).toBe(2);
  });

  it('says what is missing, per category', () => {
    const g = bare(setup(addItem([], 'cookbook')));
    expect(canStoreAll(g, 'food')).toBe('Nobody at the base is carrying food.');
    expect(canStoreAll(g, 'weapon')).toBe('Nobody at the base is carrying weapons.');
    expect(canStoreItems(g, 'h1', 'medicine')).toMatch(/has no medicine/);
    expect(canStoreAll(bare(setup([])), 'all')).toBe('Nobody at the base is carrying anything.');
  });

  it('refuses the lot (never part of it) when it will not all fit', () => {
    const g = kit();
    // 75 wood × 2 kg fills the 150 kg of storage.
    const full = { ...g, baseInventory: addItem([], 'wood', 75) };
    expect(canStoreAll(full, 'all')).toMatch(/Base storage is full/);
    expect(canStoreAll(full, 'food')).toMatch(/Base storage is full/);
    expect(storeAll(full, 'all')).toBe(full); // nothing moved
    expect(canStoreItems(full, 'h2', 'food')).toMatch(/Base storage is full/);
  });
});
