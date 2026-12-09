import { newGame } from './newGame';
import { MIN_SUPPORTED_VERSION, type Migration } from './migrations';
import { deserialize, loadSave, readSaveVersion, SAVE_VERSION, serialize } from './save';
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

  it('upgrades an older save and says it was upgraded', () => {
    const state = newGame('TEST-1');
    const old = JSON.stringify({ version: MIN_SUPPORTED_VERSION, state });
    const loaded = loadSave(old);
    expect(loaded.state).toEqual({ ...state, upgradedFrom: MIN_SUPPORTED_VERSION });
    expect(loaded.from).toBe(MIN_SUPPORTED_VERSION);
    expect(loaded.olderStart).toBe(true);
  });

  it('remembers the oldest version a run was upgraded from', () => {
    const state = newGame('TEST-1');
    expect(loadSave(serialize(state)).state.upgradedFrom).toBeNull();
    const once = JSON.stringify({ version: SAVE_VERSION - 1, state });
    expect(loadSave(once).state.upgradedFrom).toBe(SAVE_VERSION - 1);
    // Upgraded again later: it keeps the first, older version.
    const twice = JSON.stringify({
      version: SAVE_VERSION - 1,
      state: { ...state, upgradedFrom: 89 },
    });
    expect(loadSave(twice).state.upgradedFrom).toBe(89);
  });

  it('a current save needs no upgrade', () => {
    const loaded = loadSave(serialize(newGame('TEST-1')));
    expect(loaded.from).toBe(SAVE_VERSION);
    expect(loaded.olderStart).toBe(false);
  });

  it('rejects saves older than the oldest it can upgrade, so a fresh run starts', () => {
    const old = JSON.stringify({ version: MIN_SUPPORTED_VERSION - 1, state: newGame('TEST-1') });
    expect(() => deserialize(old)).toThrow(/too old to upgrade/);
  });

  it('only a newRuns step marks the run as started under older rules', () => {
    const state = newGame('TEST-1');
    const old = JSON.stringify({ version: SAVE_VERSION - 1, state });
    const format: Migration = { kind: 'format', note: 'test', migrate: (data) => data };
    expect(loadSave(old, { [SAVE_VERSION - 1]: format }).olderStart).toBe(false);
  });

  it('names the step that failed', () => {
    const old = JSON.stringify({ version: SAVE_VERSION - 1, state: newGame('TEST-1') });
    const broken: Migration = {
      kind: 'format',
      note: 'test',
      migrate: () => {
        throw new Error('boom');
      },
    };
    expect(() => loadSave(old, { [SAVE_VERSION - 1]: broken })).toThrow(
      `Could not upgrade save from version ${SAVE_VERSION - 1}: boom`,
    );
  });

  it('a missing step is still an error', () => {
    const old = JSON.stringify({ version: SAVE_VERSION - 1, state: newGame('TEST-1') });
    expect(() => loadSave(old, {})).toThrow(/No migration/);
  });

  it('a step that breaks the data fails validation', () => {
    const old = JSON.stringify({ version: SAVE_VERSION - 1, state: newGame('TEST-1') });
    const wrong: Migration = { kind: 'format', note: 'test', migrate: () => ({ seed: '' }) };
    expect(() => loadSave(old, { [SAVE_VERSION - 1]: wrong })).toThrow();
  });

  it('rejects saves from a newer version', () => {
    const future = JSON.stringify({ version: SAVE_VERSION + 1, state: newGame('TEST-1') });
    expect(() => deserialize(future)).toThrow(/newer version/);
  });

  it('reads the version of a save without loading it', () => {
    expect(readSaveVersion(serialize(newGame('TEST-1')))).toBe(SAVE_VERSION);
    expect(readSaveVersion('{"version":12,"state":"broken"}')).toBe(12);
    expect(readSaveVersion('not json')).toBeNull();
    expect(readSaveVersion('{"state":{}}')).toBeNull();
    expect(readSaveVersion('[1]')).toBeNull();
  });
});
