import type { ItemId } from '@/content';
import { addItem } from '..';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { treatBites } from './treat';

/** A starting game whose first survivor was just bitten, with nothing to treat it but `items` in storage. */
function bitten(items: ItemId[], clinic = false): GameState {
  const game = newGame('TREAT-1', undefined, 'chef');
  let baseInventory: GameState['baseInventory'] = [];
  for (const item of items) baseInventory = addItem(baseInventory, item, 1, 0);
  const infection = {
    bittenAtTurn: 0,
    incubation: 12,
    site: 'arm' as const,
    cutAttempted: false,
    cleanAttempted: false,
    suppressedFor: 0,
    suppressedTotal: 0,
  };
  return {
    ...game,
    baseInventory,
    base: clinic
      ? {
          ...game.base,
          facilities: [...game.base.facilities, 'clinic'],
          levels: { ...game.base.levels, clinic: 1 },
        }
      : game.base,
    humans: game.humans.map((h, i) => ({ ...h, inventory: [], ...(i === 0 ? { infection } : {}) })),
  };
}
const stock = (game: GameState) => game.baseInventory.map((s) => s.item);

describe('treatBites', () => {
  it('uses the Serum before anything else', () => {
    const after = treatBites(bitten(['serum', 'antiseptic', 'bandages'], true));
    expect(after.humans[0]?.infection).toBeNull();
    expect(stock(after)).toEqual(['antiseptic', 'bandages']);
  });

  it('cuts at a Clinic when there is nothing to clean the wound with', () => {
    const after = treatBites(bitten(['bandages', 'antibiotics'], true));
    expect(after.humans[0]?.infection).toBeNull();
    expect(stock(after)).toEqual(['antibiotics']);
  });

  it('holds off with Antibiotics what it can’t stop, one dose at a time', () => {
    const held = treatBites(bitten(['antibiotics', 'antibiotics']));
    expect(held.humans[0]?.infection?.suppressedFor).toBeGreaterThan(0);
    expect(treatBites(held)).toBe(held);
  });

  it('leaves a group with no bites alone', () => {
    const game = newGame('TREAT-1', undefined, 'chef');
    expect(treatBites(game)).toBe(game);
  });
});
