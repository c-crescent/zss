import { newGame } from './newGame';
import { selfRepairWeapons } from './selfRepair';
import type { GameState } from './state';
import { resolveTurn } from './turn';

const game = newGame('MENDING');
const spear = (durability: number) => ({ item: 'ameNoNuboko' as const, quantity: 1, durability });

/** The phase on a copy. */
function mended(g: GameState): GameState {
  const draft = structuredClone(g);
  selfRepairWeapons(draft);
  return draft;
}

describe('self-mending weapons', () => {
  it('get 20 durability back a turn, up to their maximum (120)', () => {
    const [h1, ...rest] = game.humans;
    if (!h1) throw new Error('no survivor');
    const g = { ...game, humans: [{ ...h1, inventory: [spear(50)] }, ...rest] };
    expect(mended(g).humans[0]?.inventory[0]?.durability).toBe(70);
    const nearly = { ...game, humans: [{ ...h1, inventory: [spear(110)] }, ...rest] };
    expect(mended(nearly).humans[0]?.inventory[0]?.durability).toBe(120);
  });

  it('mend wherever they are: base storage, a location, the caravan', () => {
    const [loc, ...others] = game.locations;
    if (!loc) throw new Error('no location');
    const g: GameState = {
      ...game,
      baseInventory: [spear(0)],
      locations: [{ ...loc, hidden: { ...loc.hidden, items: [spear(10)] } }, ...others],
      caravan: { arrivedAtTurn: 0, leavesAtTurn: 12, stock: [spear(100)] },
    };
    const after = mended(g);
    expect(after.baseInventory[0]?.durability).toBe(20);
    expect(after.locations[0]?.hidden.items[0]?.durability).toBe(30);
    expect(after.caravan?.stock[0]?.durability).toBe(120);
  });

  it('re-equips a broken one once it has mended, if nothing else is equipped', () => {
    const [h1, ...rest] = game.humans;
    if (!h1) throw new Error('no survivor');
    const g = { ...game, humans: [{ ...h1, inventory: [spear(0)] }, ...rest] };
    expect(mended(g).humans[0]?.inventory[0]?.equipped).toBe(true);
  });

  it('leaves ordinary weapons alone, and runs every turn', () => {
    const [h1, ...rest] = game.humans;
    if (!h1) throw new Error('no survivor');
    const worn = { item: 'crowbar' as const, quantity: 1, durability: 5 };
    const g = {
      ...game,
      base: { ...game.base, staticDefence: 100_000 },
      humans: [{ ...h1, inventory: [worn, spear(0)] }, ...rest],
    };
    const after = resolveTurn(resolveTurn(g));
    const inv = after.humans.find((h) => h.id === 'h1')?.inventory ?? [];
    expect(inv.find((s) => s.item === 'crowbar')?.durability).toBe(5);
    expect(inv.find((s) => s.item === 'ameNoNuboko')?.durability).toBe(40);
  });
});
