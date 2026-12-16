import { missingSampleFeatures } from './harness';
import {
  addField,
  asRecord,
  MIGRATIONS,
  MIN_SUPPORTED_VERSION,
  newRunsOnly,
  removeField,
  renameField,
  runMigrations,
  sampleVersionNeeded,
  type Migration,
} from './migrations';
import { loadSave, SAVE_VERSION, serialize } from './save';
import { resolveTurn } from './turn';

// The committed sample saves (docs/save-migrations.md), written by
// `npm run save-sample` (or, for 89, by the 0.7.6-beta build), parsed once.
const SAMPLE_FILES = import.meta.glob<string>('./fixtures/saves/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const samples = Object.entries(SAMPLE_FILES).map(([path, text]) => {
  const version = Number(/\/v(\d+)\.json$/.exec(path)?.[1]);
  return { path, version, text, loaded: loadSave(text) };
});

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
});

describe('runMigrations', () => {
  const format = (migrate: (data: unknown) => unknown): Migration => ({
    kind: 'format',
    note: 'test',
    migrate,
  });

  it('runs the steps in order, and newRuns steps pass the data through', () => {
    const steps = {
      1: format((d) => ({ ...(d as object), a: 1 })),
      2: newRunsOnly('test'),
      3: format((d) => ({ ...(d as object), b: 2 })),
    };
    expect(runMigrations({}, 1, 4, steps)).toEqual({ data: { a: 1, b: 2 }, olderStart: true });
    expect(runMigrations({}, 3, 4, steps)).toEqual({ data: { b: 2 }, olderStart: false });
    const data = {};
    expect(runMigrations(data, 4, 4, steps)).toEqual({ data, olderStart: false });
  });

  it('only a newRuns step marks the run as started under older rules', () => {
    expect(runMigrations({}, 1, 2, { 1: format((d) => d) }).olderStart).toBe(false);
    expect(runMigrations({}, 1, 2, { 1: newRunsOnly('test') }).olderStart).toBe(true);
  });

  it('names the step that failed, keeping the original error', () => {
    const boom = new Error('boom');
    const steps = {
      1: newRunsOnly('test'),
      2: format(() => {
        throw boom;
      }),
    };
    expect(() => runMigrations({}, 1, 3, steps)).toThrow(
      'Could not upgrade save from version 2: boom',
    );
    try {
      runMigrations({}, 1, 3, steps);
    } catch (error) {
      expect((error as Error).cause).toBe(boom);
    }
  });

  it('a missing step is an error', () => {
    expect(() => runMigrations({}, 1, 3, { 1: newRunsOnly('test') })).toThrow(
      'No migration from save version 2.',
    );
  });
});

describe('format steps', () => {
  it('93: adds upgradedFrom as null, keeping a value already there', () => {
    const step = MIGRATIONS[93];
    if (step?.kind !== 'format') throw new Error('step 93 should change the format');
    expect(step.migrate({ seed: 'S' })).toEqual({ seed: 'S', upgradedFrom: null });
    expect(step.migrate({ upgradedFrom: 89 })).toEqual({ upgradedFrom: 89 });
  });

  it('94: a built Parking Area becomes Storage Area levels', () => {
    const step = MIGRATIONS[94];
    if (step?.kind !== 'format') throw new Error('step 94 should change the format');
    const state = (facilities: string[], levels: object) => ({
      baseInventory: [],
      base: { facilities, levels, builtAtTurn: { parkingArea: 7 }, construction: [] },
    });
    // No Storage Area yet: it is built at the Parking Area's level, on its turn.
    expect(step.migrate(state(['well', 'parkingArea'], { parkingArea: 2 }))).toEqual({
      baseInventory: [],
      base: {
        facilities: ['well', 'logistics'],
        levels: { logistics: 2 },
        builtAtTurn: { logistics: 7 },
        construction: [],
      },
    });
    // A Storage Area already there keeps the higher level.
    const both = step.migrate(
      state(['logistics', 'parkingArea'], { logistics: 4, parkingArea: 2 }),
    ) as { base: { facilities: string[]; levels: object } };
    expect(both.base.facilities).toEqual(['logistics']);
    expect(both.base.levels).toEqual({ logistics: 4 });
  });

  it('94: a Parking Area under construction is dropped and its materials returned', () => {
    const step = MIGRATIONS[94];
    if (step?.kind !== 'format') throw new Error('step 94 should change the format');
    const migrated = step.migrate({
      baseInventory: [{ item: 'wood', quantity: 3 }],
      base: {
        facilities: [],
        levels: {},
        builtAtTurn: {},
        construction: [
          { facility: 'parkingArea', toLevel: 1, spent: { wood: 8, components: 5 } },
          { facility: 'well', toLevel: 1, spent: {} },
        ],
      },
    }) as { baseInventory: unknown[]; base: { construction: { facility: string }[] } };
    expect(migrated.base.construction.map((c) => c.facility)).toEqual(['well']);
    expect(migrated.baseInventory).toEqual([
      { item: 'wood', quantity: 11 },
      { item: 'components', quantity: 5 },
    ]);
  });
});

describe('95: story milestones', () => {
  const migrate = (turnsElapsed: number, humans: unknown[]) => {
    const step = MIGRATIONS[95];
    if (step?.kind !== 'format') throw new Error('95 is a format step');
    return (step.migrate({ turnsElapsed, humans }) as { story: unknown }).story;
  };

  it('a run before day 50 has nothing waiting, whatever milestones it has passed', () => {
    expect(migrate(0, [{}])).toEqual({ pending: null, wonAtTurn: null });
    expect(migrate(195, [{}])).toEqual({ pending: null, wonAtTurn: null });
  });

  it('a run already past day 50 has won, and is told so', () => {
    expect(migrate(196, [{}])).toEqual({ pending: 'day50', wonAtTurn: 196 });
    expect(migrate(260, [{}])).toEqual({ pending: 'day50', wonAtTurn: 196 });
  });

  it('a run that is over won only if it outlived that dawn', () => {
    expect(migrate(150, [])).toEqual({ pending: null, wonAtTurn: null });
    expect(migrate(196, [])).toEqual({ pending: null, wonAtTurn: null });
    expect(migrate(197, [])).toEqual({ pending: null, wonAtTurn: 196 });
  });
});

it('96: a run gets an empty place for story events, and keeps its story', () => {
  const step = MIGRATIONS[96];
  if (step?.kind !== 'format') throw new Error('96 is a format step');
  expect(step.migrate({ story: { pending: 'day10', wonAtTurn: null } })).toEqual({
    story: { pending: 'day10', wonAtTurn: null, event: null, told: [] },
  });
});

it('97: a won run that played on has stayed; one still reading the story gets to answer', () => {
  const step = MIGRATIONS[97];
  if (step?.kind !== 'format') throw new Error('97 is a format step');
  const ending = (pending: string | null, wonAtTurn: number | null) =>
    (step.migrate({ story: { pending, wonAtTurn } }) as { story: { ending: unknown } }).story
      .ending;
  expect(ending(null, null)).toBeNull();
  expect(ending('day10', null)).toBeNull();
  expect(ending('day50', 196)).toBeNull();
  expect(ending('victory', 196)).toBe('stay');
  expect(ending(null, 196)).toBe('stay');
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

describe('sampleVersionNeeded', () => {
  const format: Migration = { kind: 'format', note: 'test', migrate: (data) => data };
  const newRuns = newRunsOnly('test');
  const min = MIN_SUPPORTED_VERSION;

  it('is the oldest supported version when every step only changes new runs', () => {
    expect(
      sampleVersionNeeded(min + 3, { [min]: newRuns, [min + 1]: newRuns, [min + 2]: newRuns }),
    ).toBe(min);
  });

  it('is the version the newest format step reaches', () => {
    expect(
      sampleVersionNeeded(min + 3, { [min]: newRuns, [min + 1]: format, [min + 2]: newRuns }),
    ).toBe(min + 2);
    expect(
      sampleVersionNeeded(min + 3, { [min]: newRuns, [min + 1]: newRuns, [min + 2]: format }),
    ).toBe(min + 3);
  });
});

describe('sample saves', () => {
  it('there is a sample for the newest version that needs one', () => {
    // After a format change, run `npm run save-sample` (docs/save-migrations.md).
    const needed = sampleVersionNeeded(SAVE_VERSION);
    expect(samples.map((s) => s.version)).toContain(needed);
  });

  it('there is no sample a version does not need', () => {
    // Below MIN_SUPPORTED_VERSION a sample can't load any more: delete it.
    // After a newRuns step it only repeats the sample before it.
    const stray = samples
      .map((s) => s.version)
      .filter(
        (v) =>
          v < MIN_SUPPORTED_VERSION ||
          v > SAVE_VERSION ||
          (v > MIN_SUPPORTED_VERSION && MIGRATIONS[v - 1]?.kind !== 'format'),
      );
    expect(stray).toEqual([]);
  });

  describe.each(samples)('$path', ({ version, text, loaded }) => {
    it('is a mid-game save of the version in its name, and upgrades the same way every time', () => {
      expect(loaded.from).toBe(version);
      expect((JSON.parse(text) as { version: unknown }).version).toBe(version);
      expect(loaded.state.upgradedFrom).toBe(version < SAVE_VERSION ? version : null);
      expect(missingSampleFeatures(loaded.state)).toEqual([]);
      expect(loadSave(text)).toEqual(loaded);
    });

    it('plays on for 20 turns and still saves and loads', () => {
      let game = loaded.state;
      for (let i = 0; i < 20; i++) game = resolveTurn(game);
      expect(game.turnsElapsed).toBe(loaded.state.turnsElapsed + 20);
      expect(loadSave(serialize(game)).state).toEqual(game);
    });
  });
});
