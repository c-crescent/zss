import { addItem, countItem, type Human, type InventoryStack } from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';
import {
  canStoreAllMaterials,
  canStoreMaterials,
  storeAllMaterials,
  storeMaterials,
} from './transfer';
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

describe('storing all materials at base', () => {
  it('moves every material into storage and leaves everything else', () => {
    const g = setup(
      addItem(addItem(addItem([], 'wood', 3), 'components', 2), 'rope'),
      addItem([], 'wood', 4),
    );
    const next = storeMaterials(g, 'h1');
    expect(h1(next).inventory.map((s) => s.item)).toEqual(['rope']);
    expect(countItem(next.baseInventory, 'wood')).toBe(7);
    expect(countItem(next.baseInventory, 'components')).toBe(2);
  });

  it('only works at the base', () => {
    const g = setup(addItem([], 'wood', 3));
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(canStoreMaterials(away, 'h1')).toBe('Only at the base.');
    expect(storeMaterials(away, 'h1')).toBe(away);
  });

  it('needs something to store', () => {
    const g = setup(addItem([], 'rope'));
    expect(canStoreMaterials(g, 'h1')).toMatch(/has no materials/);
  });

  it('overflows into a new storage stack past 99', () => {
    const g = setup(addItem([], 'wood', 10), addItem([], 'wood', 95));
    const next = storeMaterials(g, 'h1');
    expect(next.baseInventory.filter((s) => s.item === 'wood').map((s) => s.quantity)).toEqual([
      99, 6,
    ]);
  });
});

describe('storing everyone’s materials at base', () => {
  const two = (): GameState => {
    const g = setup(addItem(addItem([], 'wood', 3), 'rope'));
    return {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h2' ? { ...h, inventory: addItem([], 'components', 2) } : h,
      ),
    };
  };

  it('collects from every survivor at the base', () => {
    const next = storeAllMaterials(two());
    expect(countItem(next.baseInventory, 'wood')).toBe(3);
    expect(countItem(next.baseInventory, 'components')).toBe(2);
    expect(next.humans.every((h) => !h.inventory.some((s) => s.item === 'wood'))).toBe(true);
    expect(h1(next).inventory.map((s) => s.item)).toEqual(['rope']);
  });

  it('leaves survivors who are away alone', () => {
    const g = two();
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h2'] },
    ]);
    const next = storeAllMaterials(away);
    expect(countItem(next.baseInventory, 'wood')).toBe(3);
    expect(countItem(next.baseInventory, 'components')).toBe(0);
  });

  it('is refused when nobody at the base carries materials', () => {
    const g = setup(addItem([], 'rope'));
    expect(canStoreAllMaterials(g)).toMatch(/Nobody at the base/);
    expect(storeAllMaterials(g)).toBe(g);
  });
});
