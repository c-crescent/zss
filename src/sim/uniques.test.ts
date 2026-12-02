import { UNIQUE_ITEM_IDS } from '@/content';
import { addItem } from './humans';
import { newGame } from './newGame';
import { deserialize, serialize } from './save';
import type { GameState } from './state';
import { isUnique, recordLooted, unavailableUniques } from './uniques';

const game = newGame('UNIQUES');
const [a, b] = UNIQUE_ITEM_IDS;
if (!a || !b) throw new Error('need 2 uniques');

describe('unique weapons', () => {
  it('starts a run with none looted', () => {
    expect(game.uniquesLooted).toEqual([]);
    expect(unavailableUniques(game).size).toBe(0);
  });

  it('records a looted unique once, and nothing else', () => {
    const draft = structuredClone(game);
    recordLooted(draft, a);
    recordLooted(draft, a);
    recordLooted(draft, 'crowbar');
    expect(draft.uniquesLooted).toEqual([a]);
    expect(isUnique(a)).toBe(true);
    expect(isUnique('crowbar')).toBe(false);
    expect(deserialize(serialize(draft))).toEqual(draft);
  });

  it('keeps looted ones and ones lying on the map out of the pool', () => {
    const [loc, ...rest] = game.locations;
    if (!loc) throw new Error('no location');
    const g: GameState = {
      ...game,
      uniquesLooted: [a],
      locations: [{ ...loc, hidden: { ...loc.hidden, items: addItem([], b) } }, ...rest],
    };
    expect(unavailableUniques(g)).toEqual(new Set([a, b]));
  });
});
