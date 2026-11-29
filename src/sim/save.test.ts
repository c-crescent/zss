import { newGame } from './newGame';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { resolveTurn } from './turn';

describe('save/load', () => {
  it('round-trips a game state exactly', () => {
    let s = newGame('TEST-5');
    for (let i = 0; i < 10; i++) s = resolveTurn(s);
    expect(deserialize(serialize(s))).toEqual(s);
  });

  it('a loaded game continues identically to the original', () => {
    const s = resolveTurn(newGame('TEST-5'));
    const loaded = deserialize(serialize(s));
    expect(resolveTurn(loaded)).toEqual(resolveTurn(s));
  });

  it('rejects corrupted saves', () => {
    const bad = JSON.stringify({ version: SAVE_VERSION, state: { turnsElapsed: 'nope' } });
    expect(() => deserialize(bad)).toThrow();
  });

  it('rejects older saves that have no migration, so a fresh run starts', () => {
    const old = JSON.stringify({ version: SAVE_VERSION - 1, state: newGame('TEST-1') });
    expect(() => deserialize(old)).toThrow(/No migration/);
  });

  it('rejects saves from a newer version', () => {
    const future = JSON.stringify({ version: SAVE_VERSION + 1, state: newGame('TEST-1') });
    expect(() => deserialize(future)).toThrow(/newer version/);
  });
});
