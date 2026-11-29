import 'fake-indexeddb/auto';
import { newGame, resolveTurn } from '@/sim';
import { deleteSave, loadGame, saveGame } from './db';

describe('persistence', () => {
  it('saves and loads a slot', async () => {
    const s = resolveTurn(newGame('TEST-3'));
    await saveGame('test', s);
    expect(await loadGame('test')).toEqual(s);
    await deleteSave('test');
    expect(await loadGame('test')).toBeNull();
  });
});
