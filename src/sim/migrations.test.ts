import {
  addField,
  asRecord,
  MIGRATIONS,
  MIN_SUPPORTED_VERSION,
  newRunsOnly,
  removeField,
  renameField,
} from './migrations';
import { SAVE_VERSION } from './save';

describe('migration table', () => {
  it('has a step from every supported version up to the current one', () => {
    // A bump of SAVE_VERSION without MIGRATIONS[previous] fails here
    // (docs/save-migrations.md).
    const missing: number[] = [];
    for (let v = MIN_SUPPORTED_VERSION; v < SAVE_VERSION; v++) {
      if (!MIGRATIONS[v]) missing.push(v);
    }
    expect(missing).toEqual([]);
  });

  it('has no steps outside the supported range', () => {
    const versions = Object.keys(MIGRATIONS).map(Number);
    expect(versions.filter((v) => v < MIN_SUPPORTED_VERSION || v >= SAVE_VERSION)).toEqual([]);
  });

  it('every step has a note', () => {
    for (const step of Object.values(MIGRATIONS)) expect(step.note.trim()).not.toBe('');
  });

  it('a newRuns step passes the data through untouched', () => {
    const data = { a: 1 };
    const step = newRunsOnly('test');
    expect(step.kind).toBe('newRuns');
    expect(step.migrate(data)).toBe(data);
  });
});

describe('migration helpers', () => {
  it('asRecord accepts plain objects and names what is wrong otherwise', () => {
    const obj = { a: 1 };
    expect(asRecord(obj, 'state')).toBe(obj);
    expect(() => asRecord(null, 'state.base')).toThrow('state.base is not an object');
    expect(() => asRecord([], 'state.humans')).toThrow('state.humans is not an object');
    expect(() => asRecord(3, 'state')).toThrow('state is not an object');
  });

  it('addField only fills in a missing field', () => {
    const obj: Record<string, unknown> = { kept: null };
    addField(obj, 'kept', 5);
    addField(obj, 'added', []);
    expect(obj).toEqual({ kept: null, added: [] });
  });

  it('renameField moves a value and ignores a missing one', () => {
    const obj: Record<string, unknown> = { old: 1 };
    renameField(obj, 'old', 'new');
    renameField(obj, 'absent', 'other');
    expect(obj).toEqual({ new: 1 });
  });

  it('removeField deletes a field', () => {
    const obj: Record<string, unknown> = { gone: 1, kept: 2 };
    removeField(obj, 'gone');
    expect(obj).toEqual({ kept: 2 });
  });
});
